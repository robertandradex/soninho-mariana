-- =====================================================================
-- PERMITIR QUE CO-RESPONSÁVEIS VEJAM O NOME UM DO OUTRO NOS REGISTROS
-- Execute este script no SQL Editor do Supabase se desejar liberar
-- a leitura mútua dos nomes de quem registrou sono, fralda, mamada, etc.
-- =====================================================================

-- 1. Políticas RLS para tabela usuarios (permitir ver nome de co-responsáveis do mesmo bebê)
drop policy if exists "usuario ve co-responsaveis" on public.usuarios;
create policy "usuario ve co-responsaveis"
  on public.usuarios for select
  using (
    auth.uid() = id
    or exists (
      select 1 from public.usuario_bebe ub1
      join public.usuario_bebe ub2 on ub1.bebe_id = ub2.bebe_id
      where ub1.usuario_id = auth.uid() and ub2.usuario_id = public.usuarios.id
    )
  );

-- 2. Políticas RLS para usuario_bebe (permitir ver os membros da mesma família)
drop policy if exists "usuario ve vinculos do mesmo bebe" on public.usuario_bebe;
create policy "usuario ve vinculos do mesmo bebe"
  on public.usuario_bebe for select
  using (public.tem_acesso_ao_bebe(bebe_id));

-- 3. Função RPC com SECURITY DEFINER para obter todos os cuidadores de um bebê com segurança
create or replace function public.obter_cuidadores_bebe(p_bebe_id uuid)
returns table (
  usuario_id uuid,
  nome text,
  papel text
)
language sql security definer stable
as $$
  select u.id as usuario_id, u.nome, ub.papel
  from public.usuario_bebe ub
  join public.usuarios u on u.id = ub.usuario_id
  where ub.bebe_id = p_bebe_id
    and public.tem_acesso_ao_bebe(p_bebe_id);
$$;
