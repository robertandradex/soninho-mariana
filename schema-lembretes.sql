-- ============================================================
-- ATUALIZAÇÃO: public.lembretes (Sincronização entre Pais)
-- Execute no SQL Editor do Supabase para adicionar colunas
-- nativas de conclusão e evitar duplicação de doses de remédio.
-- ============================================================

-- 1. Adiciona coluna de última data/hora de conclusão
alter table public.lembretes
  add column if not exists ultima_conclusao timestamptz;

-- 2. Adiciona coluna de quem concluiu
alter table public.lembretes
  add column if not exists concluido_por uuid references public.usuarios(id) on delete set null;

-- 3. Adiciona nome amigável do responsável no momento da conclusão
alter table public.lembretes
  add column if not exists concluido_por_nome text;

-- 4. Índice para busca rápida de status
create index if not exists idx_lembretes_ultima_conclusao on public.lembretes(ultima_conclusao);

-- 5. Garante publicação Realtime para a tabela lembretes
-- (permite que o outro celular receba o aviso instantâneo)
alter publication supabase_realtime add table public.lembretes;
