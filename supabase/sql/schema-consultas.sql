-- ============================================================
-- TABELA: public.consultas (Consultas Periódicas e Emergências)
-- ============================================================

create table if not exists public.consultas (
  id                    uuid primary key default gen_random_uuid(),
  bebe_id               uuid not null references public.bebes(id) on delete cascade,
  tipo                  text not null default 'periodica', -- 'periodica' | 'emergencia' | 'especialista' | 'retorno'
  titulo                text not null,                     -- ex: "Consulta Pediátrica 2 Meses", "Pronto-Socorro - Febre"
  data_hora             timestamptz not null default now(),
  medico_clinica        text,                              -- ex: "Dra. Juliana - Pediatra", "Hospital Albert Einstein"
  motivo                text,                              -- ex: "Rotina / Puericultura", "Febre de 38.5C e tosse"
  diagnostico           text,                              -- parecer médico / diagnóstico
  observacoes           text,                              -- orientações médicas, conduta, receitas
  peso_kg               numeric(5,3),                      -- peso aferido na consulta
  altura_cm             numeric(4,1),                      -- altura aferida na consulta
  perimetro_cefalico_cm numeric(4,1),                      -- perímetro cefálico aferido
  documento_id          uuid references public.documentos(id) on delete set null,
  documento_url         text,                              -- link direto para visualização do anexo
  documento_nome        text,                              -- nome amigável do arquivo
  documento_tipo        text,                              -- MIME type (ex: application/pdf, image/jpeg)
  registrado_por        uuid references public.usuarios(id) on delete set null,
  criado_em             timestamptz default now(),
  atualizado_em         timestamptz default now()
);

-- Índices de consulta rápida
create index if not exists idx_consultas_bebe_id on public.consultas(bebe_id);
create index if not exists idx_consultas_data_hora on public.consultas(data_hora desc);
create index if not exists idx_consultas_tipo on public.consultas(tipo);

-- Habilita RLS (Row Level Security)
alter table public.consultas enable row level security;

-- Políticas de acesso por família (usuario_bebe)
drop policy if exists "usuario le consultas do bebe"       on public.consultas;
drop policy if exists "usuario insere consultas do bebe"   on public.consultas;
drop policy if exists "usuario atualiza consultas do bebe" on public.consultas;
drop policy if exists "usuario deleta consultas do bebe"   on public.consultas;

create policy "usuario le consultas do bebe"
  on public.consultas for select
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = consultas.bebe_id
    )
  );

create policy "usuario insere consultas do bebe"
  on public.consultas for insert
  with check (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = consultas.bebe_id
    )
  );

create policy "usuario atualiza consultas do bebe"
  on public.consultas for update
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = consultas.bebe_id
    )
  );

create policy "usuario deleta consultas do bebe"
  on public.consultas for delete
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = consultas.bebe_id
    )
  );

-- Habilita realtime no supabase
alter publication supabase_realtime add table public.consultas;
