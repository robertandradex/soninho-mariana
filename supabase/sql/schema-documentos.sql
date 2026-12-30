-- ============================================================
-- TABELA: public.documentos (Exames, Receitas, Atestados e Documentos)
-- ============================================================

create table if not exists public.documentos (
  id              uuid primary key default gen_random_uuid(),
  bebe_id         uuid not null references public.bebes(id) on delete cascade,
  titulo          text not null,
  categoria       text not null default 'exame', -- 'exame' | 'receita' | 'atestado' | 'relatorio' | 'outro'
  data_documento  date not null default current_date,
  medico_clinica  text,
  observacoes     text,
  arquivo_url     text not null,
  arquivo_path    text not null,
  arquivo_nome    text not null,
  arquivo_tipo    text,                          -- ex: 'application/pdf', 'image/jpeg'
  arquivo_tamanho bigint,                        -- tamanho em bytes
  registrado_por  uuid references public.usuarios(id) on delete set null,
  criado_em       timestamptz default now(),
  atualizado_em   timestamptz default now()
);

-- Índices para performance
create index if not exists idx_documentos_bebe_id on public.documentos(bebe_id);
create index if not exists idx_documentos_data on public.documentos(data_documento desc);
create index if not exists idx_documentos_categoria on public.documentos(categoria);

-- Habilita RLS
alter table public.documentos enable row level security;

-- Políticas de acesso por família (usuario_bebe)
drop policy if exists "usuario le documentos do bebe"       on public.documentos;
drop policy if exists "usuario insere documentos do bebe"   on public.documentos;
drop policy if exists "usuario atualiza documentos do bebe" on public.documentos;
drop policy if exists "usuario deleta documentos do bebe"   on public.documentos;

create policy "usuario le documentos do bebe"
  on public.documentos for select
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = documentos.bebe_id
    )
  );

create policy "usuario insere documentos do bebe"
  on public.documentos for insert
  with check (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = documentos.bebe_id
    )
  );

create policy "usuario atualiza documentos do bebe"
  on public.documentos for update
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = documentos.bebe_id
    )
  );

create policy "usuario deleta documentos do bebe"
  on public.documentos for delete
  using (
    exists (
      select 1 from public.usuario_bebe ub
      where ub.usuario_id = auth.uid()
        and ub.bebe_id = documentos.bebe_id
    )
  );

-- Habilita realtime no supabase
alter publication supabase_realtime add table public.documentos;

-- ============================================================
-- STORAGE BUCKET: documentos (PRIVADO desde a migração de 30/12/2026)
-- ============================================================
-- NÃO volte este bucket para público: exame/receita de bebê não é arquivo
-- público, e o caminho `<bebe_id>/<arquivo>` expõe o bebe_id. O app exibe
-- por URL assinada de 1h (documentosService.obterUrlDocumento).
-- A definição completa e atual das policies está em
-- migracao-2026-12-30-item5-seguranca.sql — rode aquela, não recrie
-- policies amplas ("qualquer autenticado") aqui.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos',
  'documentos',
  false,
  20971520, -- 20MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'];
