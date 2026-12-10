-- ============================================================
-- TABELAS: public.temperaturas e public.medicamentos
-- Execute no SQL Editor do Supabase se desejar persistir
-- os registros de temperatura e medicação diretamente no Postgres.
-- ============================================================

-- 1. TABELA DE TEMPERATURAS (Aferição de febre)
create table if not exists public.temperaturas (
  id                        uuid primary key default gen_random_uuid(),
  bebe_id                   uuid not null references public.bebes(id) on delete cascade,
  temperatura               numeric(3,1) not null,             -- ex: 37.8
  horario                   timestamptz not null default now(),
  metodo                    text not null default 'axilar',    -- 'axilar' | 'auricular' | 'frontal' | 'retal'
  medicamento_administrado  text,                              -- ex: "Paracetamol 4 gotas"
  observacao                text,
  registrado_por            uuid references public.usuarios(id) on delete set null,
  criado_em                 timestamptz default now()
);

create index if not exists idx_temperaturas_bebe_id on public.temperaturas(bebe_id);
create index if not exists idx_temperaturas_horario on public.temperaturas(horario desc);

-- 2. TABELA DE MEDICAMENTOS (Administração de doses e vitaminas)
create table if not exists public.medicamentos (
  id                        uuid primary key default gen_random_uuid(),
  bebe_id                   uuid not null references public.bebes(id) on delete cascade,
  nome                      text not null,                     -- ex: "Vitamina D", "Paracetamol Gotas"
  dosagem                   text not null,                     -- ex: "4 gotas", "2.5 ml"
  via                       text not null default 'oral',      -- 'oral' | 'nasal' | 'topica' | 'inalatoria'
  horario                   timestamptz not null default now(),
  motivo                    text,                              -- ex: "Febre", "Cólica", "Rotina"
  observacao                text,
  registrado_por            uuid references public.usuarios(id) on delete set null,
  criado_em                 timestamptz default now()
);

create index if not exists idx_medicamentos_bebe_id on public.medicamentos(bebe_id);
create index if not exists idx_medicamentos_horario on public.medicamentos(horario desc);

-- 3. Habilita Row Level Security (RLS)
alter table public.temperaturas enable row level security;
alter table public.medicamentos enable row level security;

-- Políticas de RLS para temperaturas
drop policy if exists "usuario le temperaturas do bebe" on public.temperaturas;
create policy "usuario le temperaturas do bebe" on public.temperaturas
  for select using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = temperaturas.bebe_id
    )
  );

drop policy if exists "usuario insere temperaturas do bebe" on public.temperaturas;
create policy "usuario insere temperaturas do bebe" on public.temperaturas
  for insert with check (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = temperaturas.bebe_id
    )
  );

drop policy if exists "usuario deleta temperaturas do bebe" on public.temperaturas;
create policy "usuario deleta temperaturas do bebe" on public.temperaturas
  for delete using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = temperaturas.bebe_id
    )
  );

-- Políticas de RLS para medicamentos
drop policy if exists "usuario le medicamentos do bebe" on public.medicamentos;
create policy "usuario le medicamentos do bebe" on public.medicamentos
  for select using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = medicamentos.bebe_id
    )
  );

drop policy if exists "usuario insere medicamentos do bebe" on public.medicamentos;
create policy "usuario insere medicamentos do bebe" on public.medicamentos
  for insert with check (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = medicamentos.bebe_id
    )
  );

drop policy if exists "usuario deleta medicamentos do bebe" on public.medicamentos;
create policy "usuario deleta medicamentos do bebe" on public.medicamentos
  for delete using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid() and ub.bebe_id = medicamentos.bebe_id
    )
  );

-- 4. Adiciona ao Realtime do Supabase
alter publication supabase_realtime add table public.temperaturas;
alter publication supabase_realtime add table public.medicamentos;
