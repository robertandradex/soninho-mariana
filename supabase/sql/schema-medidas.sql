-- ============================================================
-- TABELA: public.medidas (Acompanhamento de Crescimento SBP / OMS)
-- ============================================================

create table if not exists public.medidas (
  id                    uuid primary key default gen_random_uuid(),
  bebe_id               uuid not null references public.bebes(id) on delete cascade,
  data                  date not null default current_date,
  peso_kg               numeric(5,3),          -- ex: 4.150 kg
  altura_cm             numeric(4,1),          -- ex: 54.5 cm
  perimetro_cefalico_cm numeric(4,1),          -- ex: 36.5 cm
  observacao            text,
  registrado_por        uuid references public.usuarios(id) on delete set null,
  criado_em             timestamptz default now()
);

-- Habilita RLS
alter table public.medidas enable row level security;

-- Políticas de acesso por família (usuario_bebe)
drop policy if exists "usuario le medidas do bebe"       on public.medidas;
drop policy if exists "usuario insere medidas do bebe"   on public.medidas;
drop policy if exists "usuario atualiza medidas do bebe" on public.medidas;
drop policy if exists "usuario deleta medidas do bebe"   on public.medidas;

create policy "usuario le medidas do bebe"
  on public.medidas for select
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = medidas.bebe_id
    )
  );

create policy "usuario insere medidas do bebe"
  on public.medidas for insert
  with check (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = medidas.bebe_id
    )
  );

create policy "usuario atualiza medidas do bebe"
  on public.medidas for update
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = medidas.bebe_id
    )
  );

create policy "usuario deleta medidas do bebe"
  on public.medidas for delete
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = medidas.bebe_id
    )
  );

-- Habilita realtime no supabase
alter publication supabase_realtime add table public.medidas;
