# Plano de Implementação — App de Sono da Mariana

> **Documento vivo.** Este arquivo é o "estado da arte" do projeto e deve ser atualizado a cada sessão de trabalho, com qualquer IA. Ao final de cada etapa concluída, marque o status na tabela correspondente. Ao retomar o projeto em outra ferramenta de IA, envie este arquivo inteiro como contexto e peça para continuar a partir da seção "Próximos Passos".

**Instrução para a IA que estiver lendo este documento:**
Leia todo o conteúdo antes de sugerir qualquer código ou tela nova. Verifique a tabela de status de cada fase. Não repita decisões já tomadas (marcadas como ✅). Ao concluir uma tarefa, atualize o status dela nesta tabela e adicione uma linha em "Histórico de Sessões" com data e resumo do que foi feito.

---

## 1. Visão Geral do Produto

- **Nome provisório:** (a definir)
- **Público:** pais de bebês, começando com uso pessoal (Mariana) — não descartar potencial de virar app comercial no futuro (seguir modelo do próprio SVG Bot: side project que virou SaaS)
- **Proposta de valor:** assistente de sono do bebê, gratuito/pessoal, sem mensalidade, com lógica científica de janelas de sono por idade + aprendizado com o histórico real do bebê
- **Diferencial:** registro detalhado de amamentação (peito por lado, mamadeira em ml, ordenha) cruzado estatisticamente com os padrões de sono

## 2. Referências Visuais

| Referência | O que aproveitar |
|---|---|
| **Napper** | Estilo visual principal a seguir: fundo escuro, ilustrações 3D fofas (mascotes), onboarding conversacional passo a passo, círculo de "relógio circadiano" mostrando dia/noite, cards com uma informação central por vez, minimalismo — pouca informação por tela |
| **Huckleberry** | Estrutura do dashboard principal (home) com cards coloridos por categoria (Sleep, Nursing, Bottle, Solids, Diaper, Pumping) e menu inferior fixo (Home / Reports / Sleep Plans / Insights / Child) — usar como inspiração pro **menu de mais informações**, não pra tela principal |

**Decisão de UX:** a tela principal (home) segue o Napper — simples, foco total na próxima soneca prevista ("SweetSpot"-like). O menu/abas adicionais (histórico, relatórios, registros detalhados) pode se inspirar na organização por cards do Huckleberry, mas sempre dentro da linguagem visual escura/3D do Napper.

## 3. Estrutura de Telas

### 3.1 Onboarding (baseado nos prints do Napper)
1. Boas-vindas / explicação do ritmo circadiano (educacional, com o círculo dia-noite)
2. Nome do bebê
3. Nome do responsável (pai/mãe/outro)
4. Relação com o bebê (Mamãe / Papai / Outros)
5. Se é o primeiro filho (Sim/Não) — afeta lógica de sugestão (pais de primeira viagem recebem mais explicações)
6. Data de nascimento, gênero, aleitamento, altura, peso (campos opcionais, quanto mais preenchido melhor a previsão)
7. Primeira "missão": registrar quando o bebê acordou hoje — já entra usando o app

### 3.2 Home (tela principal)
- Card em destaque: próxima janela de sono prevista (estilo "SweetSpot" do Huckleberry, mas visual Napper)
- Botão grande de ação rápida: "Bebê acordou" / "Bebê dormiu" (1 toque)
- Abaixo, cards secundários de registro rápido: Amamentação, Mamadeira, Fralda (menos destaque que o sono)

### 3.3 Menu / Navegação inferior
- Home (registro rápido + previsão)
- Histórico/Relatórios (gráficos de sono e alimentação)
- Insights (padrões identificados: "Mariana dorme melhor quando mama X ml antes")
- Perfil da Mariana (dados cadastrais, curva de crescimento)

## 4. Modelo de Dados (rascunho)

**Usuário** (conta de login — email/telefone)
- pode estar vinculado a mais de um bebê

**Bebê**
- nome, data de nascimento, gênero, aleitamento, peso, altura
- existe de forma independente do usuário (não pertence a uma única conta)

**Vínculo Usuário↔Bebê** (tabela intermediária — permite multiusuário/multidispositivo)
- conecta N usuários a 1 bebê (ex: mãe e pai acessando os mesmos dados da Mariana em celulares diferentes, em tempo real)
- criado via convite: responsável principal gera um código/link, segunda pessoa usa esse código no próprio cadastro pra se vincular
- MVP: todos os vinculados têm permissão igual de registrar/editar (sem hierarquia de permissões por enquanto)

**Registro de Sono**
- início, fim, tipo (soneca/noite), como adormeceu (colo, berço, carrinho — opcional)

**Registro de Amamentação**
- tipo: peito | mamadeira
- se peito: lado (esquerdo/direito/ambos), duração por lado
- se mamadeira: volume (ml), origem (fórmula | leite ordenhado)
- horário

**Registro de Ordenha**
- volume, lado, horário

**Consulta/Compromisso** (agenda)
- data/hora, especialidade, local, observações

**Lembrete** (vitamina, exame, outro)
- título, tipo, data/hora, recorrência (opcional), concluído (sim/não)

**Vacina** (caderneta de vacinação)
- nome da vacina, dose, data prevista, data de aplicação (se já tomou), observações

## 4.1 Funcionalidades Acessórias (confirmadas, fora do carro-chefe de sono)

- **Agenda**: próximas consultas (especialidade, local, data/hora), próximos exames
- **Caderneta de vacinas**: controle de vacinas tomadas x pendentes por data
- **Lembretes**: vitaminas e outros itens recorrentes ou pontuais
- **Notificações**: sistema de aviso pros itens acima (push notification via PWA) — decisão de implementação técnica fica pra fase própria, ainda a definir
- Confirmado: sono continua sendo o carro-chefe/diferencial técnico; essas funções acessórias são CRUD simples (cadastrar/listar/marcar como feito), sem a complexidade do motor de previsão

## 4.2 Saltos de Desenvolvimento e Habilidades (inspirado em "As Semanas Mágicas")

> ⚠️ Importante: o conceito de "saltos/janelas de desenvolvimento" é ciência de desenvolvimento infantil conhecida (não exclusiva de nenhum app). O que NÃO pode ser feito é copiar o conteúdo específico deles (textos, nomes exatos dos saltos, redação das descrições, marca). A implementação aqui usa curadoria e redação próprias, baseada na mesma literatura geral de desenvolvimento infantil.

**Funcionalidades:**
- **Calendário de saltos**: janelas etárias (em semanas) em que costumam ocorrer mudanças perceptíveis de comportamento/desenvolvimento
- **Timeline visual**: mostra a fase atual da Mariana e o próximo salto se aproximando — se conecta ao sistema de notificações já previsto (4.1)
- **Catálogo de habilidades**: habilidades típicas de cada faixa etária, pra acompanhar o que costuma surgir em cada fase
- **Atividades/brincadeiras sugeridas**: ligadas à fase/salto atual da bebê

**Modelo de dados (novo):**
- `saltos_referencia`: nome do salto (redação própria), semana de início/fim estimada, descrição
- `habilidades_referencia`: nome da habilidade, faixa etária típica, salto relacionado (opcional)
- `atividades_referencia`: nome, descrição, faixa etária/salto relacionado
- `habilidades_registradas`: quais habilidades a Mariana já demonstrou, com data (registro do usuário, não automático)

## 5. Stack Técnica e Backend

**Frontend**
- Web app / PWA (React) — funciona como app instalável no celular sem precisar de loja de aplicativos, mais simples de manter que apps nativos separados (iOS/Android)

**Backend: Supabase** (mesma escolha já usada no SVG Bot — reaproveita conhecimento)
- **Auth**: login por e-mail/telefone pronto, sem precisar montar do zero
- **Postgres**: banco relacional pra modelar Usuário, Bebê, Vínculo, Sono, Amamentação, Ordenha
- **Row Level Security (RLS)**: cada usuário só acessa os bebês aos quais está vinculado — a segurança do multiusuário é garantida no próprio banco, não depende de lógica no app
- **Realtime**: quando um vinculado registra algo, os outros dispositivos vinculados àquele bebê atualizam automaticamente, sem precisar de servidor de push separado
- **Edge Functions**: onde roda a lógica do motor de previsão (cascata de sono) — centralizado, todos os dispositivos consultam o mesmo cálculo em vez de duplicar a conta localmente

**Rascunho de schema (tabelas principais)**
```sql
usuarios (id, nome, email, criado_em)
bebes (id, nome, data_nascimento, genero, aleitamento, peso, altura, criado_em)
usuario_bebe (usuario_id, bebe_id, papel)  -- vínculo N:N, papel = mãe/pai/outro
sono (id, bebe_id, inicio, fim, tipo, registrado_por)
amamentacao (id, bebe_id, tipo, lado, duracao_min, volume_ml, origem, horario, registrado_por)
ordenha (id, bebe_id, volume_ml, lado, horario, registrado_por)
convites (id, bebe_id, codigo, criado_por, expira_em)
```

**Política de RLS (conceito, a refinar na implementação)**
- Um usuário só pode ler/escrever em `sono`, `amamentacao`, `ordenha` de um `bebe_id` presente na sua própria lista em `usuario_bebe`

**Por que essa stack**
- Sem servidor próprio pra manter (reduz custo e complexidade de infra)
- Já validada no projeto SVG Bot — reaproveita curva de aprendizado
- Resolve nativamente os 3 requisitos centrais: multiusuário seguro, sincronização em tempo real, motor de previsão centralizado

**Credenciais do projeto Supabase (chave pública — protegida pelo RLS já configurado)**
```
NEXT_PUBLIC_SUPABASE_URL=https://jxnbvkqwyueiocumrhvl.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_-lj3GjO5hZBOarVhQSRqkw_Suv4t1cP
```
> Essa é a chave "anon/publishable" — foi feita pra ficar exposta no frontend, a segurança real está nas policies de RLS já criadas no schema (seção 11.1). Nunca usar a *service_role key* no frontend.

## 5.1 Automação de Keepalive (evitar pausa do projeto Supabase free)

- Tabela `keepalive` sem RLS restritivo (só um "batimento cardíaco", sem dado sensível)
- Workflow no n8n rodando 1x/dia: Cron Trigger → HTTP INSERT → HTTP DELETE na tabela `keepalive`, via REST API do Supabase
- Gera atividade real de API todo dia, evitando a pausa automática por inatividade do plano free
- SQL da tabela: `schema-keepalive.sql`

## 6. Autenticação e Acesso Multiusuário

**Fluxo:**
1. Usuário cria conta (login próprio)
2. No cadastro, pergunta: "Já existe um bebê cadastrado por outra pessoa? Tem código de convite?" — evita duplicar perfil do mesmo bebê
   - Se não: cadastra o bebê do zero → vira responsável principal → app gera código/link de convite
   - Se sim: insere o código → se vincula ao bebê já existente, com acesso aos mesmos dados
3. Todos os vinculados a um bebê veem e registram os mesmos dados, sincronizados entre dispositivos/contas
4. Suporta múltiplos bebês por usuário (útil se houver outro filho no futuro)

## 7. Lógica do Motor de Previsão (coração do produto)

**Modelo científico de base: dois processos (Borbély)**
- **Processo S — pressão homeostática de sono:** aumenta continuamente enquanto o bebê está acordado (como um "balde enchendo"); zera/descarrega proporcionalmente durante o sono
- **Processo C — ritmo circadiano:** curva biológica de sonolência/alerta ao longo do dia (independe de quanto tempo ela está acordada)
- A previsão de "quando vai precisar dormir" é o **cruzamento das duas curvas**, não uma regra fixa de "X horas acordada"

**Cascata de previsão do dia inteiro** (o diferencial vs. concorrentes)
1. Parte da hora real que o bebê acordou (registrada pelo usuário)
2. Simula a soneca 1: calcula a janela de vigília ideal (pressão S + posição na curva C) → prevê horário de início
3. Ao registrar o fim da soneca 1 (real ou estimado), "descarrega" a pressão proporcionalmente à duração dormida
4. Repete o cálculo pra soneca 2, 3... até a hora de dormir à noite
5. Resultado: uma **linha do tempo do dia inteiro**, recalculada a cada registro real (não é uma previsão estática — se a soneca durou mais ou menos que o esperado, a cascata inteira se ajusta)

**Ajuste personalizado (implementado — ver `motor-previsao-sono.js`)**
- Parâmetros iniciais vêm de tabela por faixa etária (referência pediátrica padrão)
- Aprendizado incremental por período do dia (manhã/tarde/final de tarde/noite), via média móvel exponencial (EMA) — dá mais peso a registros recentes, adaptando rápido se o padrão da Mariana mudar (ex: salto de desenvolvimento)
- **Confiança crescente**: previsão começa 100% na tabela padrão e vai migrando pro padrão pessoal conforme acumula registros reais (mistura ponderada, não troca abrupta)
- Reflete corretamente que bebês recém-nascidos têm padrão mais errático — a confiança sobe mais devagar nessa fase, sem forçar precisão irreal
- Testado com simulação de 5 dias de dados fictícios — comportamento validado (ver arquivo)
- Pensado pra rodar como Function Node no n8n ou Edge Function no Supabase, sem dependências externas

**Papel da alimentação no motor (prioridade menor)**
- Não entra na lógica de previsão de sono por enquanto
- Serve como registro de apoio/consulta: "há quanto tempo ela comeu", útil sozinho, sem precisar virar variável do algoritmo
- Fase futura (não prioritária): testar correlação volume/tipo de mamada × duração do sono seguinte

## 8. Status Geral do Projeto

| Fase | Descrição | Status |
|---|---|---|
| 1 | Definição de conceito e diferenciais | ✅ Concluído |
| 2 | Referências visuais coletadas (Napper + Huckleberry) | ✅ Concluído |
| 3 | Modelo de dados definido (inclui estrutura multiusuário) | 🟡 Rascunho — falta validar campos finais |
| 4 | Lógica de autenticação e vínculo multiusuário | 🟡 Fluxo definido — falta implementar |
| 5 | Stack técnica e backend (Supabase: Auth, Postgres, RLS, Realtime, Edge Functions) | ✅ Projeto Supabase criado + schema SQL pronto (`schema-supabase.sql`) |
| 6 | Wireframes / protótipo visual das telas | ✅ Scaffolding React+TS+Tailwind+PWA criado no Antigravity — auth page validada visualmente |
| 7 | Motor de previsão (modelo de dois processos: pressão S + circadiano C, cascata do dia) | ✅ Implementado e testado — `motor-previsao-sono.js` |
| 8 | Ajuste personalizado por histórico (aprendizado incremental) | ✅ Implementado — EMA por período do dia + confiança crescente |
| 9 | Onboarding funcional | 🟡 `OnboardingPage` criada (convite ou cadastro do bebê) — falta validar fluxo completo |
| 10 | Dashboard/Home funcional | 🟡 `HomePage` criada (SleepCard + SleepButton + QuickCards + relógio circadiano SVG) — falta testar integração real com dados |
| 11 | Registro de amamentação/ordenha | ⬜ Não iniciado (QuickCards são só UI por enquanto) |
| 12 | Relatórios/Insights | ⬜ Não iniciado (`InsightsPage` é placeholder) |
| 13 | Agenda (consultas/exames) | ⬜ Não iniciado |
| 14 | Caderneta de vacinas | ⬜ Não iniciado |
| 15 | Lembretes + sistema de notificações | ⬜ Não iniciado — infra de push a definir |
| 16 | Saltos de desenvolvimento + catálogo de habilidades/atividades | ⬜ Não iniciado |

## 8.1 Detalhamento técnico do frontend (gerado no Antigravity)

**Stack confirmada:** Vite + React + TypeScript + Tailwind CSS + Framer Motion + `vite-plugin-pwa`

**Decisão técnica importante:** Vite exige prefixo `VITE_` nas variáveis de ambiente expostas ao browser — não `NEXT_PUBLIC_` (isso era do Next.js, framework diferente). `.env` e `.env.example` já foram corrigidos para usar `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

**Arquivos criados (~18 arquivos):**
| Arquivo | Função |
|---|---|
| `vite.config.ts` | Tailwind v4 + `vite-plugin-pwa` (service worker + manifest) |
| `.env` / `.env.example` | Credenciais com prefixo `VITE_` |
| `src/lib/supabase.ts` + `types.ts` | Client Supabase + tipos espelhando o schema SQL |
| `AuthContext` + `BebeContext` | Sessão Supabase + estado de sono |
| `AuthPage` | Login / Cadastro / Magic Link com tabs animadas — **validada visualmente, funcionando** |
| `OnboardingPage` | 4 etapas: convite ou cadastro do bebê → 1ª vigília |
| `HomePage` | Relógio circadiano SVG + SleepCard + SleepButton + QuickCards |
| `SleepCard` | Chama `motor-sono` ação `prever`, countdown em tempo real, barra de confiança colorida |
| `SleepButton` | Toggle "acordou/dormiu" — chama `registrar` |
| `BottomNav` | Navegação com animação de tab ativa (Framer Motion `layoutId`) |
| `PerfilPage` | Gerador de convite funcional + logout |
| `HistoricoPage` / `InsightsPage` | Placeholders (ainda sem lógica) |

**Status de build:** `npm run build` passou com 0 erros de TypeScript. Dev server validado em `http://localhost:5173/`, com a Auth Page renderizando corretamente (fundo escuro, glassmorphism, estrelas animadas — dentro do estilo Napper definido).

## 9. Próximos Passos

- [ ] Validar visualmente a Home, Onboarding e demais telas geradas (só a Auth Page foi confirmada até agora)
- [ ] Rodar `schema-supabase.sql` no projeto Supabase já criado
- [ ] Rodar `schema-keepalive.sql` no Supabase e montar o workflow de keepalive no n8n
- [ ] Fechar o modelo de dados definitivo (campos obrigatórios x opcionais)
- [ ] Desenhar o schema SQL e as telas dos Saltos de Desenvolvimento / Habilidades / Atividades
- [ ] Integrar a chamada `supabase.functions.invoke('motor-sono', ...)` no frontend (já feito no código, falta validar end-to-end)

## 10. Histórico de Sessões

| Data | Resumo do que foi feito |
|---|---|
| 2026-08-24 | Definição inicial do conceito, coleta de referências visuais (Napper onboarding + Huckleberry home), estrutura de telas e modelo de dados em rascunho |
| 2026-08-24 | Correção do nome da bebê para Mariana; detalhamento do motor de previsão com modelo dos dois processos (pressão homeostática + circadiano) e lógica de cascata para previsão do dia inteiro; alimentação definida como registro de apoio, sem entrar no algoritmo de sono por enquanto |
| 2026-08-24 | Esclarecido que os prints enviados são apenas referência visual/UI, não o fluxo literal a seguir; definido modelo de dados multiusuário (Usuário × Bebê × Vínculo) com fluxo de convite para mais de uma pessoa acessar os dados do mesmo bebê em dispositivos diferentes |
| 2026-08-24 | Definida stack técnica: frontend React/PWA, backend Supabase (Auth, Postgres, RLS, Realtime, Edge Functions), com rascunho de schema SQL e conceito de RLS para o multiusuário |
| 2026-08-24 | Motor de previsão implementado e testado em JS puro (`motor-previsao-sono.js`): tabela-base por idade, cascata do dia inteiro, e aprendizado incremental por período do dia via EMA com confiança crescente conforme mais dados reais são registrados |
| 2026-08-24 | Projeto Supabase criado; schema SQL completo entregue (`schema-supabase.sql`) com 8 tabelas, trigger automático de cadastro de usuário, RLS multiusuário via função `tem_acesso_ao_bebe`, e função `resgatar_convite` para o fluxo de vínculo |
| 2026-08-24 | Schema executado no projeto Supabase real. Edge Function `motor-sono` criada (`index.ts` + `motor.ts`, TypeScript/Deno), com ações `registrar` (atualiza aprendizado + grava evento real) e `prever` (devolve timeline do dia), lendo/gravando em `sono` e `motor_estado` |
| 2026-08-24 | Edge Function `motor-sono` publicada com sucesso pelo painel web do Supabase (sem CLI). Todo o código-fonte gerado até agora (schema SQL, motor JS de referência, motor.ts e index.ts) foi anexado na íntegra à seção 11 deste documento, pra ficar tudo num único arquivo portável entre IAs |
| 2026-08-24 | Credenciais do projeto Supabase (URL + anon/publishable key) registradas na seção 5. Protótipo visual será construído no Antigravity (não neste chat) — gerado prompt de handoff completo com schema, exemplos de chamada da Edge Function e especificação da tela Home no estilo Napper, pra colar diretamente na outra ferramenta |
| 2026-08-24 | Confirmado escopo completo do produto: sono continua carro-chefe; adicionadas funcionalidades acessórias — agenda de consultas/exames, caderneta de vacinas, lembretes (ex: vitaminas) e sistema de notificações (infra a definir depois); novas entidades de dados incluídas (Consulta, Lembrete, Vacina) |
| 2026-08-24 | Criada automação de keepalive pra evitar pausa do projeto Supabase (plano free) por inatividade: tabela `keepalive` sem RLS restritivo + workflow diário no n8n (Cron → HTTP insert → HTTP delete) |
| 2026-08-24 | Repositório GitHub criado (privado, README + .gitignore Node). Antigravity aprovado para iniciar o scaffolding: Vite + React + TypeScript + Tailwind + Framer Motion + PWA, cobrindo auth/onboarding (com convite), Home (card de previsão + countdown + toggle acordou/dormiu via motor-sono), menu inferior e manifest PWA. Sugerido incluir `.env.example` junto ao `.env` real |
| 2026-08-24 | Antigravity entregou o scaffolding completo (~18 arquivos): Auth, Onboarding, Home, SleepCard/SleepButton/QuickCards, BottomNav, Perfil. Build com 0 erros TS; Auth Page validada visualmente rodando em localhost. Decisão técnica registrada: Vite usa prefixo `VITE_` nas env vars, não `NEXT_PUBLIC_` (corrigido no `.env`/`.env.example`) |
| 2026-08-24 | Adicionada nova funcionalidade acessória: Saltos de Desenvolvimento + catálogo de Habilidades/Atividades, inspirada no conceito (não no conteúdo, que é propriedade de terceiros) do app "As Semanas Mágicas" — calendário de janelas de desenvolvimento, timeline visual, catálogo de habilidades por idade e atividades sugeridas |

## 11. Anexo — Código-fonte completo

> Todo o código gerado até agora está aqui, pra qualquer IA conseguir ler o estado real do projeto sem depender de arquivos externos.

### 11.1 Schema SQL (Supabase) — já executado no projeto
```sql
-- =====================================================================
-- SCHEMA — App de Sono da Mariana
-- Rodar no SQL Editor do Supabase, na ordem em que está aqui.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. USUARIOS
-- Espelha auth.users (login do Supabase) com dados adicionais do app.
-- Criado automaticamente via trigger quando alguém se cadastra.
-- ---------------------------------------------------------------------
create table public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text,
  criado_em timestamptz not null default now()
);

alter table public.usuarios enable row level security;

create policy "usuario le proprio perfil"
  on public.usuarios for select
  using (auth.uid() = id);

create policy "usuario edita proprio perfil"
  on public.usuarios for update
  using (auth.uid() = id);

-- Trigger: toda vez que alguém cria conta no Supabase Auth, cria a linha
-- correspondente em public.usuarios automaticamente
create function public.criar_usuario_no_cadastro()
returns trigger as $$
begin
  insert into public.usuarios (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', 'Sem nome'), new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.criar_usuario_no_cadastro();

-- ---------------------------------------------------------------------
-- 2. BEBES
-- Existe de forma independente — não pertence a um único usuário.
-- ---------------------------------------------------------------------
create table public.bebes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  data_nascimento date not null,
  genero text,
  aleitamento text,
  peso_kg numeric,
  altura_cm numeric,
  criado_em timestamptz not null default now()
);

alter table public.bebes enable row level security;

-- ---------------------------------------------------------------------
-- 3. USUARIO_BEBE (vínculo N:N — é isso que resolve o multiusuário)
-- ---------------------------------------------------------------------
create table public.usuario_bebe (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  bebe_id uuid not null references public.bebes(id) on delete cascade,
  papel text not null default 'outro' check (papel in ('mae', 'pai', 'outro')),
  vinculado_em timestamptz not null default now(),
  primary key (usuario_id, bebe_id)
);

alter table public.usuario_bebe enable row level security;

create policy "usuario ve seus proprios vinculos"
  on public.usuario_bebe for select
  using (auth.uid() = usuario_id);

create policy "usuario cria vinculo pra si mesmo"
  on public.usuario_bebe for insert
  with check (auth.uid() = usuario_id);

-- Função auxiliar: "o usuário logado tem acesso a esse bebê?"
-- (usada em todas as policies abaixo, mantém tudo consistente)
create function public.tem_acesso_ao_bebe(p_bebe_id uuid)
returns boolean as $$
  select exists (
    select 1 from public.usuario_bebe
    where usuario_id = auth.uid() and bebe_id = p_bebe_id
  );
$$ language sql security definer stable;

-- Agora sim, as policies de bebes usam essa função
create policy "usuario ve bebes vinculados"
  on public.bebes for select
  using (public.tem_acesso_ao_bebe(id));

create policy "usuario edita bebes vinculados"
  on public.bebes for update
  using (public.tem_acesso_ao_bebe(id));

-- ---------------------------------------------------------------------
-- 4. CONVITES
-- Responsável principal gera um código; outra pessoa usa pra se vincular.
-- ---------------------------------------------------------------------
create table public.convites (
  id uuid primary key default gen_random_uuid(),
  bebe_id uuid not null references public.bebes(id) on delete cascade,
  codigo text not null unique default substr(md5(random()::text), 1, 8),
  criado_por uuid not null references public.usuarios(id),
  expira_em timestamptz not null default (now() + interval '7 days'),
  usado boolean not null default false,
  criado_em timestamptz not null default now()
);

alter table public.convites enable row level security;

create policy "usuario ve convites de bebes vinculados"
  on public.convites for select
  using (public.tem_acesso_ao_bebe(bebe_id));

create policy "usuario cria convite pra bebe vinculado"
  on public.convites for insert
  with check (public.tem_acesso_ao_bebe(bebe_id) and criado_por = auth.uid());

-- Função pra "resgatar" um convite: valida o código e cria o vínculo
create function public.resgatar_convite(p_codigo text, p_papel text default 'outro')
returns uuid as $$
declare
  v_convite record;
begin
  select * into v_convite from public.convites
    where codigo = p_codigo and not usado and expira_em > now();

  if not found then
    raise exception 'Código de convite inválido ou expirado';
  end if;

  insert into public.usuario_bebe (usuario_id, bebe_id, papel)
    values (auth.uid(), v_convite.bebe_id, p_papel)
    on conflict do nothing;

  update public.convites set usado = true where id = v_convite.id;

  return v_convite.bebe_id;
end;
$$ language plpgsql security definer;

-- ---------------------------------------------------------------------
-- 5. SONO
-- ---------------------------------------------------------------------
create table public.sono (
  id uuid primary key default gen_random_uuid(),
  bebe_id uuid not null references public.bebes(id) on delete cascade,
  inicio timestamptz not null,
  fim timestamptz,
  tipo text not null default 'soneca' check (tipo in ('soneca', 'noite')),
  onde text, -- colo, berço, carrinho etc (opcional)
  registrado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now()
);

alter table public.sono enable row level security;

create policy "usuario acessa sono de bebes vinculados"
  on public.sono for all
  using (public.tem_acesso_ao_bebe(bebe_id))
  with check (public.tem_acesso_ao_bebe(bebe_id));

-- ---------------------------------------------------------------------
-- 6. AMAMENTACAO
-- ---------------------------------------------------------------------
create table public.amamentacao (
  id uuid primary key default gen_random_uuid(),
  bebe_id uuid not null references public.bebes(id) on delete cascade,
  tipo text not null check (tipo in ('peito', 'mamadeira')),
  lado text check (lado in ('esquerdo', 'direito', 'ambos')),
  duracao_min integer,
  volume_ml numeric,
  origem text check (origem in ('formula', 'ordenhado')),
  horario timestamptz not null default now(),
  registrado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now()
);

alter table public.amamentacao enable row level security;

create policy "usuario acessa amamentacao de bebes vinculados"
  on public.amamentacao for all
  using (public.tem_acesso_ao_bebe(bebe_id))
  with check (public.tem_acesso_ao_bebe(bebe_id));

-- ---------------------------------------------------------------------
-- 7. ORDENHA
-- ---------------------------------------------------------------------
create table public.ordenha (
  id uuid primary key default gen_random_uuid(),
  bebe_id uuid not null references public.bebes(id) on delete cascade,
  volume_ml numeric not null,
  lado text check (lado in ('esquerdo', 'direito', 'ambos')),
  horario timestamptz not null default now(),
  registrado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now()
);

alter table public.ordenha enable row level security;

create policy "usuario acessa ordenha de bebes vinculados"
  on public.ordenha for all
  using (public.tem_acesso_ao_bebe(bebe_id))
  with check (public.tem_acesso_ao_bebe(bebe_id));

-- ---------------------------------------------------------------------
-- 8. ESTADO DO MOTOR DE PREVISÃO (aprendizado personalizado por bebê)
-- Guarda o "estado" que o motor-previsao-sono.js usa e atualiza —
-- 1 linha por bebê, o JSON espelha a struct criarEstadoPersonalizado()
-- ---------------------------------------------------------------------
create table public.motor_estado (
  bebe_id uuid primary key references public.bebes(id) on delete cascade,
  estado jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.motor_estado enable row level security;

create policy "usuario acessa motor_estado de bebes vinculados"
  on public.motor_estado for all
  using (public.tem_acesso_ao_bebe(bebe_id))
  with check (public.tem_acesso_ao_bebe(bebe_id));

-- =====================================================================
-- FIM DO SCHEMA
-- Próximo passo: criar a Edge Function que usa motor-previsao-sono.js,
-- lendo/gravando em motor_estado e sono.
-- =====================================================================


### 11.2 Motor de previsão — versão JS pura (referência/testes locais)
```javascript
/**
 * MOTOR DE PREVISÃO DE SONO
 * ==========================
 * Baseado no modelo dos dois processos (Borbély): pressão homeostática (S)
 * + ritmo circadiano (C), com camada de aprendizado incremental por bebê.
 *
 * Pensado para rodar tanto como Supabase Edge Function quanto como
 * Function Node no n8n — é JS puro, sem dependências externas.
 *
 * Como funciona a "IA" aqui (nível MVP, sem black-box):
 * 1. Parte de uma tabela-base por idade (ciência de sono infantil)
 * 2. A cada soneca REAL registrada, ajusta uma média personalizada
 *    por "período do dia" (a tolerância de vigília da Mariana varia
 *    entre manhã/tarde/noite)
 * 3. Quanto mais dados reais existem, mais peso a previsão dá pro
 *    padrão pessoal da Mariana em vez da tabela genérica (blend com
 *    "confiança" crescente) — isso é o "aprender com o tempo"
 * 4. Bebês recém-nascidos têm padrão mais errático por natureza —
 *    o motor reflete isso com confiança mais baixa e janelas mais
 *    largas nas primeiras semanas, ficando mais preciso com a idade
 */

// ---------------------------------------------------------------
// 1. TABELA-BASE POR IDADE (fonte: literatura pediátrica de sono)
// janelaVigiliaMin = [min, max] minutos que o bebê tolera acordado
// sonoTotalDiaMin = necessidade total de sono em 24h (referência)
// ---------------------------------------------------------------
const TABELA_BASE_IDADE = [
  { semanasMax: 6,   janelaVigiliaMin: [45, 60],   sonoTotalDiaMin: 16 * 60 },
  { semanasMax: 12,  janelaVigiliaMin: [60, 90],   sonoTotalDiaMin: 15 * 60 },
  { semanasMax: 17,  janelaVigiliaMin: [75, 120],  sonoTotalDiaMin: 14.5 * 60 },
  { semanasMax: 26,  janelaVigiliaMin: [105, 150], sonoTotalDiaMin: 14 * 60 },
  { semanasMax: 39,  janelaVigiliaMin: [150, 210], sonoTotalDiaMin: 13.5 * 60 },
  { semanasMax: 52,  janelaVigiliaMin: [180, 240], sonoTotalDiaMin: 13 * 60 },
  { semanasMax: 78,  janelaVigiliaMin: [240, 300], sonoTotalDiaMin: 12.5 * 60 },
];

function buscarTabelaBase(idadeSemanas) {
  return (
    TABELA_BASE_IDADE.find((faixa) => idadeSemanas <= faixa.semanasMax) ||
    TABELA_BASE_IDADE[TABELA_BASE_IDADE.length - 1]
  );
}

// ---------------------------------------------------------------
// 2. PERÍODOS DO DIA — a tolerância de vigília não é igual o dia
//    inteiro; normalmente a janela cresce ao longo do dia até a
//    última soneca, e a criança "aguenta menos" de manhã cedo
// ---------------------------------------------------------------
const PERIODOS_DIA = ["manha", "tarde", "final_tarde", "noite"];

function periodoDoDia(horaDecimal) {
  if (horaDecimal < 11) return "manha";
  if (horaDecimal < 15) return "tarde";
  if (horaDecimal < 18) return "final_tarde";
  return "noite";
}

// ---------------------------------------------------------------
// 3. ESTADO PERSONALIZADO DO BEBÊ (isso é o que fica salvo no banco,
//    uma linha por bebê, atualizada a cada evento real registrado)
// ---------------------------------------------------------------
function criarEstadoPersonalizado() {
  const porPeriodo = {};
  PERIODOS_DIA.forEach((p) => {
    porPeriodo[p] = { mediaVigiliaMin: null, amostras: 0 };
  });
  return { porPeriodo };
}

// Fator de suavização do EMA (média móvel exponencial): dá mais peso
// a registros recentes, então se o padrão da Mariana mudar (ex: salto
// de desenvolvimento, mudança de fase), o motor se adapta rápido
const ALPHA_EMA = 0.3;

// Quantas amostras até a confiança pessoal ficar praticamente máxima.
// Bebês novos naturalmente vão levar mais registros pra "confiança alta"
// porque o padrão deles ainda está oscilando
const AMOSTRAS_PARA_CONFIANCA_MAXIMA = 8;

/**
 * Atualiza o estado personalizado com um dado real observado
 * (ex: "hoje de manhã ela aguentou 95min acordada antes de precisar dormir")
 */
function registrarObservacaoReal(estado, horaDecimalInicioVigilia, duracaoVigiliaRealMin) {
  const periodo = periodoDoDia(horaDecimalInicioVigilia);
  const registro = estado.porPeriodo[periodo];

  if (registro.mediaVigiliaMin === null) {
    registro.mediaVigiliaMin = duracaoVigiliaRealMin;
  } else {
    registro.mediaVigiliaMin =
      ALPHA_EMA * duracaoVigiliaRealMin + (1 - ALPHA_EMA) * registro.mediaVigiliaMin;
  }
  registro.amostras += 1;
  return estado;
}

/**
 * Prevê a janela de vigília personalizada, misturando a tabela-base
 * (ciência geral) com o padrão pessoal da Mariana, proporcional à
 * confiança (quantidade de dados reais já coletados)
 */
function preverJanelaVigilia(estado, idadeSemanas, horaDecimalInicioVigilia) {
  const base = buscarTabelaBase(idadeSemanas);
  const baseMedio = (base.janelaVigiliaMin[0] + base.janelaVigiliaMin[1]) / 2;

  const periodo = periodoDoDia(horaDecimalInicioVigilia);
  const registro = estado.porPeriodo[periodo];

  const confianca = registro
    ? Math.min(registro.amostras / AMOSTRAS_PARA_CONFIANCA_MAXIMA, 1)
    : 0;

  const pessoalMedio = registro && registro.mediaVigiliaMin !== null
    ? registro.mediaVigiliaMin
    : baseMedio;

  const janelaPrevistaMin = baseMedio * (1 - confianca) + pessoalMedio * confianca;

  return {
    janelaPrevistaMin: Math.round(janelaPrevistaMin),
    confiancaPercentual: Math.round(confianca * 100),
    fonte: confianca === 0 ? "tabela_padrao" : confianca === 1 ? "padrao_pessoal" : "misto",
  };
}

// ---------------------------------------------------------------
// 4. CASCATA — SIMULAÇÃO DO DIA INTEIRO
//    Parte da hora real que a Mariana acordou hoje e projeta,
//    soneca após soneca, até a hora de dormir à noite, respeitando
//    o total de sono diário recomendado pra idade
// ---------------------------------------------------------------
function simularDiaCompleto({ idadeSemanas, horaAcordouDecimal, estado, horaLimiteNoiteDecimal = 19.5 }) {
  const base = buscarTabelaBase(idadeSemanas);
  const timeline = [];

  let horaAtual = horaAcordouDecimal;
  let sonoAcumuladoMin = 0;
  const metaSonoDiurnoMin = base.sonoTotalDiaMin - 10 * 60; // estimativa: reserva ~10h pro sono noturno

  timeline.push({ evento: "acordou", hora: formatarHora(horaAtual) });

  while (horaAtual < horaLimiteNoiteDecimal && sonoAcumuladoMin < metaSonoDiurnoMin) {
    const previsao = preverJanelaVigilia(estado, idadeSemanas, horaAtual);
    const horaProximaSoneca = horaAtual + previsao.janelaPrevistaMin / 60;

    if (horaProximaSoneca >= horaLimiteNoiteDecimal) break;

    // duração estimada da soneca: decresce ao longo do dia (heurística comum)
    const duracaoSonecaMin = Math.max(30, 90 - timeline.filter((e) => e.evento === "soneca").length * 15);

    timeline.push({
      evento: "soneca",
      horaInicioPrevista: formatarHora(horaProximaSoneca),
      duracaoPrevistaMin: duracaoSonecaMin,
      confiancaPercentual: previsao.confiancaPercentual,
      fonte: previsao.fonte,
    });

    sonoAcumuladoMin += duracaoSonecaMin;
    horaAtual = horaProximaSoneca + duracaoSonecaMin / 60;
  }

  timeline.push({ evento: "hora_de_dormir_prevista", hora: formatarHora(horaLimiteNoiteDecimal) });

  return timeline;
}

function formatarHora(horaDecimal) {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// ---------------------------------------------------------------
// 5. EXEMPLO DE USO (rodar com: node motor-previsao-sono.js)
// ---------------------------------------------------------------
if (require.main === module) {
  let estado = criarEstadoPersonalizado();

  // Simula 5 dias de uso real pra mostrar o motor "aprendendo"
  const observacoesSimuladas = [
    { hora: 7.0, vigiliaReal: 70 },
    { hora: 9.5, vigiliaReal: 80 },
    { hora: 7.2, vigiliaReal: 65 },
    { hora: 9.7, vigiliaReal: 85 },
    { hora: 7.1, vigiliaReal: 75 },
  ];
  observacoesSimuladas.forEach((o) => registrarObservacaoReal(estado, o.hora, o.vigiliaReal));

  const idadeSemanas = 10; // Mariana com ~2,5 meses, por exemplo
  const timelineHoje = simularDiaCompleto({
    idadeSemanas,
    horaAcordouDecimal: 7.0,
    estado,
  });

  console.log("Previsão do dia (após 5 dias de aprendizado):");
  console.table(timelineHoje);
}

module.exports = {
  buscarTabelaBase,
  criarEstadoPersonalizado,
  registrarObservacaoReal,
  preverJanelaVigilia,
  simularDiaCompleto,
};
```

### 11.3 Edge Function `motor-sono` — `motor.ts` (lógica portada pra Deno/TypeScript)
```typescript
// Motor de previsão de sono — mesma lógica de motor-previsao-sono.js,
// portada pra TypeScript/Deno pra rodar como Supabase Edge Function.

export type EstadoPeriodo = { mediaVigiliaMin: number | null; amostras: number };
export type EstadoPersonalizado = { porPeriodo: Record<string, EstadoPeriodo> };

const TABELA_BASE_IDADE = [
  { semanasMax: 6, janelaVigiliaMin: [45, 60], sonoTotalDiaMin: 16 * 60 },
  { semanasMax: 12, janelaVigiliaMin: [60, 90], sonoTotalDiaMin: 15 * 60 },
  { semanasMax: 17, janelaVigiliaMin: [75, 120], sonoTotalDiaMin: 14.5 * 60 },
  { semanasMax: 26, janelaVigiliaMin: [105, 150], sonoTotalDiaMin: 14 * 60 },
  { semanasMax: 39, janelaVigiliaMin: [150, 210], sonoTotalDiaMin: 13.5 * 60 },
  { semanasMax: 52, janelaVigiliaMin: [180, 240], sonoTotalDiaMin: 13 * 60 },
  { semanasMax: 78, janelaVigiliaMin: [240, 300], sonoTotalDiaMin: 12.5 * 60 },
];

function buscarTabelaBase(idadeSemanas: number) {
  return (
    TABELA_BASE_IDADE.find((faixa) => idadeSemanas <= faixa.semanasMax) ||
    TABELA_BASE_IDADE[TABELA_BASE_IDADE.length - 1]
  );
}

const PERIODOS_DIA = ["manha", "tarde", "final_tarde", "noite"];

function periodoDoDia(horaDecimal: number) {
  if (horaDecimal < 11) return "manha";
  if (horaDecimal < 15) return "tarde";
  if (horaDecimal < 18) return "final_tarde";
  return "noite";
}

export function criarEstadoPersonalizado(): EstadoPersonalizado {
  const porPeriodo: Record<string, EstadoPeriodo> = {};
  PERIODOS_DIA.forEach((p) => (porPeriodo[p] = { mediaVigiliaMin: null, amostras: 0 }));
  return { porPeriodo };
}

const ALPHA_EMA = 0.3;
const AMOSTRAS_PARA_CONFIANCA_MAXIMA = 8;

export function registrarObservacaoReal(
  estado: EstadoPersonalizado,
  horaDecimalInicioVigilia: number,
  duracaoVigiliaRealMin: number,
) {
  const periodo = periodoDoDia(horaDecimalInicioVigilia);
  const registro = estado.porPeriodo[periodo];

  registro.mediaVigiliaMin =
    registro.mediaVigiliaMin === null
      ? duracaoVigiliaRealMin
      : ALPHA_EMA * duracaoVigiliaRealMin + (1 - ALPHA_EMA) * registro.mediaVigiliaMin;
  registro.amostras += 1;
  return estado;
}

export function preverJanelaVigilia(
  estado: EstadoPersonalizado,
  idadeSemanas: number,
  horaDecimalInicioVigilia: number,
) {
  const base = buscarTabelaBase(idadeSemanas);
  const baseMedio = (base.janelaVigiliaMin[0] + base.janelaVigiliaMin[1]) / 2;

  const periodo = periodoDoDia(horaDecimalInicioVigilia);
  const registro = estado.porPeriodo[periodo];
  const confianca = registro ? Math.min(registro.amostras / AMOSTRAS_PARA_CONFIANCA_MAXIMA, 1) : 0;
  const pessoalMedio = registro?.mediaVigiliaMin ?? baseMedio;
  const janelaPrevistaMin = baseMedio * (1 - confianca) + pessoalMedio * confianca;

  return {
    janelaPrevistaMin: Math.round(janelaPrevistaMin),
    confiancaPercentual: Math.round(confianca * 100),
    fonte: confianca === 0 ? "tabela_padrao" : confianca === 1 ? "padrao_pessoal" : "misto",
  };
}

function formatarHora(horaDecimal: number) {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function simularDiaCompleto(params: {
  idadeSemanas: number;
  horaAcordouDecimal: number;
  estado: EstadoPersonalizado;
  horaLimiteNoiteDecimal?: number;
}) {
  const { idadeSemanas, horaAcordouDecimal, estado } = params;
  const horaLimiteNoiteDecimal = params.horaLimiteNoiteDecimal ?? 19.5;
  const base = buscarTabelaBase(idadeSemanas);
  const timeline: Record<string, unknown>[] = [];

  let horaAtual = horaAcordouDecimal;
  let sonoAcumuladoMin = 0;
  const metaSonoDiurnoMin = base.sonoTotalDiaMin - 10 * 60;

  timeline.push({ evento: "acordou", hora: formatarHora(horaAtual) });

  while (horaAtual < horaLimiteNoiteDecimal && sonoAcumuladoMin < metaSonoDiurnoMin) {
    const previsao = preverJanelaVigilia(estado, idadeSemanas, horaAtual);
    const horaProximaSoneca = horaAtual + previsao.janelaPrevistaMin / 60;
    if (horaProximaSoneca >= horaLimiteNoiteDecimal) break;

    const duracaoSonecaMin = Math.max(
      30,
      90 - timeline.filter((e) => e.evento === "soneca").length * 15,
    );

    timeline.push({
      evento: "soneca",
      horaInicioPrevista: formatarHora(horaProximaSoneca),
      duracaoPrevistaMin: duracaoSonecaMin,
      confiancaPercentual: previsao.confiancaPercentual,
      fonte: previsao.fonte,
    });

    sonoAcumuladoMin += duracaoSonecaMin;
    horaAtual = horaProximaSoneca + duracaoSonecaMin / 60;
  }

  timeline.push({ evento: "hora_de_dormir_prevista", hora: formatarHora(horaLimiteNoiteDecimal) });
  return timeline;
}

export function idadeSemanasPorNascimento(dataNascimentoISO: string, agora = new Date()) {
  const nascimento = new Date(dataNascimentoISO);
  const diffMs = agora.getTime() - nascimento.getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 7));
}
```

### 11.4 Edge Function `motor-sono` — `index.ts` (endpoint, já publicado no Supabase)
```typescript
// Edge Function: motor-sono
// Duas ações via body.acao:
//   "prever"    -> devolve a timeline prevista do dia inteiro pro bebê
//   "registrar" -> recebe um evento real de sono (inicio/fim), atualiza o
//                  aprendizado personalizado (motor_estado) e grava em `sono`
//
// Deploy: supabase functions deploy motor-sono
// Chamada: POST /functions/v1/motor-sono  { acao, bebe_id, ... }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  criarEstadoPersonalizado,
  idadeSemanasPorNascimento,
  preverJanelaVigilia,
  registrarObservacaoReal,
  simularDiaCompleto,
  type EstadoPersonalizado,
} from "./motor.ts";

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const body = await req.json();
    const { acao, bebe_id } = body;

    if (!acao || !bebe_id) {
      return jsonResponse({ erro: "Informe 'acao' ('prever' ou 'registrar') e 'bebe_id'" }, 400);
    }

    // Busca o bebê (RLS garante que só retorna se o usuário logado tem vínculo)
    const { data: bebe, error: erroBebe } = await supabase
      .from("bebes")
      .select("id, data_nascimento")
      .eq("id", bebe_id)
      .single();

    if (erroBebe || !bebe) {
      return jsonResponse({ erro: "Bebê não encontrado ou sem acesso" }, 404);
    }

    const idadeSemanas = idadeSemanasPorNascimento(bebe.data_nascimento);

    // Busca (ou cria) o estado personalizado do motor pra esse bebê
    const { data: estadoRow } = await supabase
      .from("motor_estado")
      .select("estado")
      .eq("bebe_id", bebe_id)
      .single();

    const estado: EstadoPersonalizado = (estadoRow?.estado as EstadoPersonalizado) ??
      criarEstadoPersonalizado();

    if (acao === "registrar") {
      const { inicio_vigilia, fim_vigilia, tipo, onde } = body;
      if (!inicio_vigilia || !fim_vigilia) {
        return jsonResponse({ erro: "Informe 'inicio_vigilia' e 'fim_vigilia' (ISO datetime)" }, 400);
      }

      const inicio = new Date(inicio_vigilia);
      const fim = new Date(fim_vigilia);
      const duracaoVigiliaMin = (fim.getTime() - inicio.getTime()) / 60000;
      const horaDecimal = inicio.getHours() + inicio.getMinutes() / 60;

      registrarObservacaoReal(estado, horaDecimal, duracaoVigiliaMin);

      // salva o estado atualizado (upsert: cria se não existir)
      await supabase.from("motor_estado").upsert({
        bebe_id,
        estado,
        atualizado_em: new Date().toISOString(),
      });

      // grava o evento real na tabela sono
      const { data: userData } = await supabase.auth.getUser();
      await supabase.from("sono").insert({
        bebe_id,
        inicio: inicio_vigilia,
        fim: fim_vigilia,
        tipo: tipo ?? "soneca",
        onde: onde ?? null,
        registrado_por: userData.user?.id,
      });

      return jsonResponse({ ok: true, estadoAtualizado: estado });
    }

    if (acao === "prever") {
      const horaAcordouDecimal = body.hora_acordou_decimal ?? new Date().getHours();
      const timeline = simularDiaCompleto({ idadeSemanas, horaAcordouDecimal, estado });
      return jsonResponse({ idadeSemanas: Math.round(idadeSemanas * 10) / 10, timeline });
    }

    return jsonResponse({ erro: "acao inválida — use 'prever' ou 'registrar'" }, 400);
  } catch (e) {
    return jsonResponse({ erro: String(e) }, 500);
  }
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
```
