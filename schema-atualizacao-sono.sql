-- =====================================================================
-- ATUALIZAÇÃO DO SCHEMA: CAMPOS RICOS PARA SONO, AMAMENTAÇÃO E ORDENHA
-- =====================================================================
-- Execute este script no SQL Editor do seu Supabase caso queira salvar
-- todos os campos de contexto (como dormiu, humor ao acordar, dificuldade,
-- observações e durações extras).
-- O app já possui fallback e funciona mesmo antes deste script ser rodado,
-- mas rodar este script garante que nenhuma informação rica seja descartada.
-- =====================================================================

-- 1. Campos extras para tabela sono
alter table public.sono add column if not exists como text;
alter table public.sono add column if not exists dificuldade text;
alter table public.sono add column if not exists como_acordou text;
alter table public.sono add column if not exists humor text;
alter table public.sono add column if not exists observacao text;

-- 2. Campos extras para amamentação
alter table public.amamentacao add column if not exists observacao text;

-- 3. Campos extras para ordenha
alter table public.ordenha add column if not exists duracao_min integer;
alter table public.ordenha add column if not exists observacao text;

-- Notificar o PostgREST para recarregar o schema cache imediatamente
notify pgrst, 'reload schema';
