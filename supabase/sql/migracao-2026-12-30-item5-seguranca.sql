-- =====================================================================
-- MIGRAÇÃO 2026-12-30 — Item 5: fechar buracos de acesso (Soninho Mariana)
-- Idempotente: pode rodar mais de uma vez sem efeito colateral.
--
-- ORDEM OBRIGATÓRIA: publicar primeiro o app 2.1.3 (URLs assinadas com
-- fallback), só depois rodar esta migração. Se o bucket virar privado
-- antes, o app antigo (URL pública) para de exibir documentos.
--
-- Buracos fechados:
--  1. Bucket `documentos` público: qualquer pessoa com o link baixava
--     exame/receita sem login, e o caminho do arquivo expõe o bebe_id.
--  2. Policies do Storage liberavam ler/listar/apagar/atualizar TODOS os
--     arquivos do bucket para qualquer conta autenticada (cadastro é
--     aberto com confirmação automática, então "autenticado" ≈ público).
--  3. `usuario_bebe`: a policy de insert só conferia `auth.uid() =
--     usuario_id`, ou seja, qualquer conta podia se vincular a qualquer
--     bebê sabendo o bebe_id (que vazava no caminho do documento),
--     sem precisar de convite.
--  4. Convite: código de 8 hex (32 bits), RPC executável por `anon`,
--     resgate não atômico, função legada `resgatar_convite` exposta e —
--     pior — policy "usuario le convite por codigo" (auth.uid() IS NOT
--     NULL) deixava QUALQUER conta ler todos os convites, com código e
--     bebe_id. Conferido em produção em 30/12/2026 (bucket public=true,
--     allowed_mime_types=null, policies amplas do Storage, insert de
--     bebes com check=true para public, 4 documentos no bucket).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Funções auxiliares (SECURITY DEFINER evita recursão de RLS)
-- ---------------------------------------------------------------------
create or replace function public.tem_acesso_ao_bebe(p_bebe_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.usuario_bebe
    where usuario_id = auth.uid() and bebe_id = p_bebe_id
  );
$$;

-- Bebê recém-criado ainda sem nenhum responsável (onboarding): é o único
-- caso em que o vínculo direto é permitido. Depois do primeiro vínculo,
-- só entra quem tiver convite (usar_convite, SECURITY DEFINER).
create or replace function public.bebe_ainda_sem_responsavel(p_bebe_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select not exists (
    select 1 from public.usuario_bebe where bebe_id = p_bebe_id
  );
$$;

-- O dono do objeto no Storage é `<bebe_id>/<arquivo>`: confere o vínculo
-- sem quebrar com pastas legadas/fora do padrão UUID.
create or replace function public.pode_acessar_documento(p_nome text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select case
    when (storage.foldername(p_nome))[1] ~
         '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then public.tem_acesso_ao_bebe(((storage.foldername(p_nome))[1])::uuid)
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 1. Bucket documentos: privado, 20MB, só PDF/JPEG/PNG/WEBP/HEIC
--    (mesma allowlist que o cliente já aplica desde a 2.1.2)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos', 'documentos', false, 20971520,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'];

-- ---------------------------------------------------------------------
-- 2. Policies do Storage: só quem está vinculado ao bebê da pasta.
--    Remove as policies antigas do bucket (amplas) antes de recriar.
-- ---------------------------------------------------------------------
do $$
declare
  p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (policyname ilike '%documento%'
           or coalesce(qual, '') ilike '%documentos%'
           or coalesce(with_check, '') ilike '%documentos%')
  loop
    execute format('drop policy if exists %I on storage.objects', p.policyname);
  end loop;
end $$;

create policy "vinculados leem documentos do bebe"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'documentos' and public.pode_acessar_documento(name));

create policy "vinculados enviam documentos do bebe"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'documentos' and public.pode_acessar_documento(name));

create policy "vinculados atualizam documentos do bebe"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'documentos' and public.pode_acessar_documento(name))
  with check (bucket_id = 'documentos' and public.pode_acessar_documento(name));

create policy "vinculados apagam documentos do bebe"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'documentos' and public.pode_acessar_documento(name));

-- ---------------------------------------------------------------------
-- 3. Vínculo bebê: fecha o auto-vínculo em bebê que já tem responsável.
--    Recria o conjunto conhecido de policies da tabela.
-- ---------------------------------------------------------------------
alter table public.usuario_bebe enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'usuario_bebe'
  loop
    execute format('drop policy if exists %I on public.usuario_bebe', p.policyname);
  end loop;
end $$;

create policy "usuario ve vinculos do mesmo bebe"
  on public.usuario_bebe for select
  to authenticated
  using (auth.uid() = usuario_id or public.tem_acesso_ao_bebe(bebe_id));

-- Onboarding (bebê novo, ainda sem responsável) continua funcionando.
-- Bebê que já tem responsável: vínculo direto é recusado; só via convite.
create policy "primeiro vinculo do bebe novo"
  on public.usuario_bebe for insert
  to authenticated
  with check (
    auth.uid() = usuario_id
    and public.bebe_ainda_sem_responsavel(bebe_id)
  );
-- Sem policy de update/delete: o app não usa; vínculo só muda via convite
-- ou pelo painel do Supabase.

-- ---------------------------------------------------------------------
-- 4. Bebês e usuários: conjunto conhecido, nada para anon.
--    (Insert de bebê é do onboarding; a trava é o vínculo do item 3.)
-- ---------------------------------------------------------------------
alter table public.bebes enable row level security;
alter table public.usuarios enable row level security;

do $$
declare
  p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('bebes', 'usuarios')
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "usuario ve bebes vinculados"
  on public.bebes for select
  to authenticated
  using (public.tem_acesso_ao_bebe(id));

create policy "usuario cria bebe"
  on public.bebes for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "usuario edita bebes vinculados"
  on public.bebes for update
  to authenticated
  using (public.tem_acesso_ao_bebe(id))
  with check (public.tem_acesso_ao_bebe(id));

create policy "usuario ve proprio perfil e co-responsaveis"
  on public.usuarios for select
  to authenticated
  using (
    auth.uid() = id
    or exists (
      select 1 from public.usuario_bebe ub1
      join public.usuario_bebe ub2 on ub1.bebe_id = ub2.bebe_id
      where ub1.usuario_id = auth.uid() and ub2.usuario_id = public.usuarios.id
    )
  );

create policy "usuario cria proprio perfil"
  on public.usuarios for insert
  to authenticated
  with check (auth.uid() = id);

create policy "usuario edita proprio perfil"
  on public.usuarios for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------
-- 5. Documentos (tabela): vinculado ao bebê e arquivo na pasta do bebê.
-- ---------------------------------------------------------------------
alter table public.documentos enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'documentos'
  loop
    execute format('drop policy if exists %I on public.documentos', p.policyname);
  end loop;
end $$;

create policy "usuario le documentos do bebe"
  on public.documentos for select
  to authenticated
  using (public.tem_acesso_ao_bebe(bebe_id));

create policy "usuario insere documentos do bebe"
  on public.documentos for insert
  to authenticated
  with check (
    public.tem_acesso_ao_bebe(bebe_id)
    and arquivo_path like bebe_id::text || '/%'
  );

create policy "usuario atualiza documentos do bebe"
  on public.documentos for update
  to authenticated
  using (public.tem_acesso_ao_bebe(bebe_id))
  with check (public.tem_acesso_ao_bebe(bebe_id));

create policy "usuario deleta documentos do bebe"
  on public.documentos for delete
  to authenticated
  using (public.tem_acesso_ao_bebe(bebe_id));

-- ---------------------------------------------------------------------
-- 6. Convites: código de 12 hex (48 bits), validade menor, resgate
--    atômico, só autenticado, função legada removida.
-- ---------------------------------------------------------------------
alter table public.convites enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'convites'
  loop
    execute format('drop policy if exists %I on public.convites', p.policyname);
  end loop;
end $$;

-- Só quem gerou vê o código (o insert com retorno continua funcionando).
create policy "usuario ve convites que criou"
  on public.convites for select
  to authenticated
  using (criado_por = auth.uid());

create policy "usuario cria convite pra bebe vinculado"
  on public.convites for insert
  to authenticated
  with check (public.tem_acesso_ao_bebe(bebe_id) and criado_por = auth.uid());
-- Sem update/delete pela API: quem marca "usado" é usar_convite (definer).

alter table public.convites
  alter column codigo set default upper(substr(md5(gen_random_uuid()::text), 1, 12));
alter table public.convites
  alter column expira_em set default (now() + interval '3 days');

-- Resgate atômico: o UPDATE ... WHERE not usado é a trava contra uso
-- duplo simultâneo. Quem já está vinculado não consome o convite.
create or replace function public.usar_convite(p_codigo text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bebe_id uuid;
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
begin
  if auth.uid() is null then
    return jsonb_build_object('erro', 'Faça login para usar o convite.')::json;
  end if;

  select bebe_id into v_bebe_id
  from public.convites
  where upper(codigo) = v_codigo and not usado and expira_em > now();

  if v_bebe_id is null then
    return jsonb_build_object('erro', 'Código inválido ou expirado. Peça um novo ao responsável.')::json;
  end if;

  if exists (
    select 1 from public.usuario_bebe
    where usuario_id = auth.uid() and bebe_id = v_bebe_id
  ) then
    return jsonb_build_object('ok', true, 'bebe_id', v_bebe_id)::json;
  end if;

  update public.convites
  set usado = true
  where upper(codigo) = v_codigo and not usado and expira_em > now()
  returning bebe_id into v_bebe_id;

  if v_bebe_id is null then
    return jsonb_build_object('erro', 'Código inválido ou expirado. Peça um novo ao responsável.')::json;
  end if;

  insert into public.usuario_bebe (usuario_id, bebe_id, papel)
  values (auth.uid(), v_bebe_id, 'outro')
  on conflict do nothing;

  return jsonb_build_object('ok', true, 'bebe_id', v_bebe_id)::json;
end;
$$;

-- Função legada (o app usa usar_convite): remove a superfície extra.
drop function if exists public.resgatar_convite(text, text);
drop function if exists public.resgatar_convite(text);

-- RPCs: anon não executa nada disso.
revoke all on function public.usar_convite(text) from public, anon;
grant execute on function public.usar_convite(text) to authenticated;
-- tem_acesso_ao_bebe continua executável por anon de propósito: é usada
-- nas policies de várias tabelas e para anon sempre retorna false
-- (auth.uid() é null); revogar quebraria a leitura vazia do anon.
revoke all on function public.obter_cuidadores_bebe(uuid) from public, anon;
grant execute on function public.obter_cuidadores_bebe(uuid) to authenticated;
revoke all on function public.bebe_ainda_sem_responsavel(uuid) from public, anon;
grant execute on function public.bebe_ainda_sem_responsavel(uuid) to authenticated;
revoke all on function public.pode_acessar_documento(text) from public, anon;
grant execute on function public.pode_acessar_documento(text) to authenticated;

commit;

-- =====================================================================
-- VERIFICAÇÃO (rodar depois, só leitura):
--   select id, public, file_size_limit, allowed_mime_types
--     from storage.buckets where id = 'documentos';        -- public = false
--   select tablename, policyname, roles, cmd, qual, with_check
--     from pg_policies
--    where (schemaname = 'storage' and tablename = 'objects')
--       or (schemaname = 'public' and tablename in
--           ('usuario_bebe','convites','bebes','usuarios','documentos'))
--    order by schemaname, tablename, policyname;
--   -- Nenhuma policy acima pode ter qual/with_check só "bucket_id =
--   -- 'documentos'" ou "true", nem papel anon/public.
-- =====================================================================
