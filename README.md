# 🌙 Soninho da Mariana

> **PWA full-stack em produção** para acompanhamento em tempo real e previsão adaptativa de sono, alimentação, saúde e desenvolvimento infantil — usado diariamente por múltiplos cuidadores em Android e iOS.

[![Acessar App em Produção](https://img.shields.io/badge/🚀_Acessar_App_em_Produção-soninhomariana.vercel.app-8B5CF6?style=for-the-badge)](https://soninhomariana.vercel.app)

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Workbox%20%2B%20Web%20Push-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Realtime%20%7C%20Storage%20%7C%20Edge%20Functions-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

---

---

## Versão 2.1.3 — documentos por URL assinada (item 5, 30/12/2026)

Preparação para fechar o bucket `documentos` em produção: visualização,
miniatura, download e compartilhamento passam a usar URL assinada de 1h
gerada a partir do `arquivo_path` (o caminho é a referência permanente;
`arquivo_url` antiga só serve de fallback durante a transição). A trava
definitiva é a migração `supabase/sql/migracao-2026-12-30-item5-seguranca.sql`
(bucket privado, policies do Storage por vínculo com o bebê, fim do
auto-vínculo em `usuario_bebe`, convite atômico de 12 caracteres só para
autenticado). Ordem: publicar esta versão primeiro, rodar a migração depois.

## Versão 2.1.2 — validações no cliente (item 5, 29/12/2026)

Ganhos seguros só no cliente, sem mexer no banco: volume, duração, peso,
altura e perímetro cefálico só gravam acima de zero e dentro de faixas sãs
(UI e camada de serviço; fora da faixa é recusado com mensagem, nunca
truncado em silêncio). `arquivo_url` só vira link/imagem/iframe/download/
compartilhamento se for https no host do próprio Supabase. Upload aceita
só PDF, JPEG, PNG, WEBP ou HEIC até 20MB, com assinatura dos bytes conferida
e tipo/extensão canônicos gravados (SVG/HTML não sobe nem renomeado).
Constraints, RLS e limites do bucket no Supabase continuam sendo a trava
definitiva e precisam de conferência em produção.

## Versão 2.1.1 — tempos em destaque (29/12/2026)

Os três tempos que os responsáveis olham direto ficam juntos e grandes no
cartão de estado da Home: acordada/dormindo há, mamou há e fralda há, com
o horário da última embaixo. Botões rápidos ficaram só com o rótulo, sem
repetir o tempo em letra miúda. Confirmação de salvo (dormiu/acordou)
corrigida: era card quase branco com texto branco; agora verde escuro com
texto claro, legível sem ofuscar de madrugada.

- **Backup da 2.1.0:** branch `backup-2.1.0-antes-destaque-tempos-2026-12-29`.

## Versão 2.1.0 — tesoura geral (29/12/2026)

Segunda rodada: Home limpa (estado, Dormiu/Acordou agora, próxima mamada e
próxima soneca em dois tiles, botões rápidos Mamada/Sono/Fralda e últimos
botões utilizados). Histórico e resumo moram só no Histórico; detalhe das
previsões (relógio do dia, janela de sono, plano do dia) em Insights >
Previsões; lembretes do dia em Família > Lembretes. Mamadeira nova
pré-preenche a última quantidade real, editável. App inteiro no mesmo
estilo, cores atuais mantidas, ícone de biblioteca no lugar de emoji.
Correções de previsão: próxima soneca enquanto dorme (acordar previsto +
janela), hora de dormir do relógio (habitual/idade, não fixa), confiança
por histórico real e teto no índice da janela do dia.

- **Backup da 2.0.0:** branch `backup-2.0.0-antes-tesoura-2026-12-29`
  (commit publicado `85a3b43`).

## Versão 2.0.0 — remodelagem visual (29/12/2026)

Remodelagem visual aprovada em protótipo: paleta quente de madrugada, estado
primeiro na Home, botões grandes de uma mão, ícones Phosphor Bold no lugar de
emoji nas telas principais e sincronização com estado honesto (falha
persistente com "Tentar de novo"). Fluxos, Supabase, push e regras de acesso
não mudaram.

- **Backup pré-remodelagem:** branch `backup-antes-remodelagem-2026-12-29`
  (estado do commit `10a855a`).
- **Rollback:** restaurar a `main` a partir dessa branch
  (`git checkout main && git reset --hard backup-antes-remodelagem-2026-12-29`,
  depois publicar normalmente) volta o app exatamente ao visual anterior.

## 💡 Sobre o Projeto

O **Soninho** nasceu de uma necessidade real: transformar registros rotineiros de um recém-nascido (sono, mamadas, fraldas, medicações, consultas e exames) em **previsões práticas para o dia a dia** e **histórico clínico pronto para o pediatra**, com sincronização instantânea entre mãe, pai e demais cuidadores.

Em vez de depender apenas de tabelas estáticas por idade, o aplicativo implementa **motores preditivos próprios em TypeScript** que aprendem o padrão individual do bebê a partir dos últimos 14 dias de histórico real.

---

## 📸 Interface do Aplicativo

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./docs/screenshots/01-home.png" alt="Home e Relógio Circadiano" width="220" />
      <br />
      <sub><b>Home & Relógio Circadiano</b><br />Sincronização ao vivo e status rápido</sub>
    </td>
    <td align="center" width="25%">
      <img src="./docs/screenshots/02-plano-dia.png" alt="Previsões do Dia e Fome" width="220" />
      <br />
      <sub><b>Plano do Dia & Fome</b><br />Previsão adaptativa com nível de confiança</sub>
    </td>
    <td align="center" width="25%">
      <img src="./docs/screenshots/03-crescimento.png" alt="Curva de Crescimento SBP/OMS" width="220" />
      <br />
      <sub><b>Curva de Crescimento</b><br />Referência SBP / OMS com percentil</sub>
    </td>
    <td align="center" width="25%">
      <img src="./docs/screenshots/04-padroes-sono.png" alt="Padrões de Sono" width="220" />
      <br />
      <sub><b>Padrões de Sono</b><br />Média diária, meta por idade e histórico</sub>
    </td>
  </tr>
</table>

---

## ✨ Principais Funcionalidades

- **🧠 Motor de Sono Adaptativo & Relógio Circadiano**:
  - Aprende janelas de vigília reais por posição no dia (1ª, 2ª, 3ª soneca e noite) e duração esperada por horário.
  - Calcula o *SweetSpot* da próxima soneca em tempo real e exibe um relógio circadiano interativo de 24h.
- **📅 Plano do Dia & Previsão de Fome**:
  - Projeta automaticamente as próximas sonecas, hora de dormir e próxima mamada com base no intervalo real entre alimentações.
- **🔄 Sincronização Multi-Cuidador em Tempo Real**:
  - Convites por código para vincular familiares ao mesmo bebê.
  - Atualização instantânea via **Supabase Realtime** (com fallback ao retornar do background no iOS/Android) e identificação de autoria em cada registro.
- **🩺 Saúde, Crescimento (SBP) & Documentos Médicos**:
  - Curvas de crescimento baseadas nas tabelas de referência da **Sociedade Brasileira de Pediatria (SBP)** (peso, estatura e perímetro cefálico).
  - Controle de consultas, medicamentos, temperatura, vacinas, saltos de desenvolvimento (*Semanas Mágicas*) e lembretes recorrentes.
  - Repositório de exames, receitas e atestados com upload, visualizador integrado e download direto via **Supabase Storage**.
- **📄 Relatório Pediátrico Exportável**:
  - Consolidação automática do histórico recente pronta para compartilhar com o pediatra em **PDF, WhatsApp, CSV e JSON**.
- **📲 PWA Instalável & Web Push**:
  - Instalável na tela inicial (Android e iOS) com Service Worker customizado (`injectManifest`) e **Supabase Edge Function** em Deno para envio de Web Push Notifications (VAPID).

---

## 🏗️ Arquitetura & Destaques de Engenharia

| Camada | Tecnologias e Decisões Técnicas |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Framer Motion, Lucide Icons |
| **Estado & Sync** | Context API (`AuthContext`, `BebeContext`) com cache local otimista, deduplicação por ID, Realtime WebSockets e ressincronização por `visibilitychange` |
| **Motores Preditivos** | Algoritmos puros e determinísticos no cliente (`motorSonoDinamico`, `motorFome`, `motorPlanoDia`), zero custo de API externa e resposta instantânea |
| **Backend (BaaS)** | Supabase (PostgreSQL + RLS, Auth, Realtime, Storage e Edge Functions em Deno) |
| **PWA & Performance Mobile** | `vite-plugin-pwa` (Workbox `injectManifest`), code-splitting via `React.lazy`, fontes não-bloqueantes, `preconnect`, precache mínimo (< 7 KB), headers `no-cache` no Vercel para SW/HTML e blindagem contra particularidades do iOS Safari |
| **Automação** | GitHub Actions agendado (`supabase-keepalive.yml`) para manter banco e Edge Function aquecidos |

---

## 📁 Estrutura do Repositório

```text
.
├── .github/
│   └── workflows/
│       └── supabase-keepalive.yml   # Rotina agendada de keepalive e push
├── docs/
│   ├── screenshots/                 # Capturas de tela exibidas neste README
│   └── plano-implementacao-baby-sleep-app.md
├── public/                          # Ícones PWA, badges e favicons
├── src/
│   ├── assets/                      # Mídias estáticas do frontend
│   ├── components/                  # Componentes de UI, gráficos, cards e modais
│   ├── contexts/                    # AuthContext e BebeContext (sessão, sync e cache)
│   ├── data/                        # Tabelas de referência (crescimento SBP)
│   ├── hooks/                       # Realtime, notificações, Web Push, cuidadores e configs
│   ├── lib/                         # Serviços Supabase, exportação e motores preditivos
│   ├── pages/                       # Rotas principais (Home, Histórico, Insights, Família, Perfil)
│   ├── utils/                       # Utilitários (frequência de ações rápidas)
│   ├── App.tsx                      # Roteamento, lazy loading e AppErrorBoundary
│   ├── sw.ts                        # Service Worker customizado (Workbox + Web Push)
│   └── types.ts                     # Tipos de domínio sincronizados com o schema
├── supabase/
│   ├── functions/
│   │   └── push-notifications/      # Edge Function (Deno) para envio de Web Push
│   └── sql/                         # Scripts SQL de schema, políticas e evoluções do banco
├── index.html
├── package.json
├── vercel.json                      # Rewrites SPA e headers de cache para PWA
└── vite.config.ts
```

---

## 🚀 Como Executar Localmente

### Pré-requisitos
- Node.js 20+
- Conta e projeto no [Supabase](https://supabase.com)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie o arquivo `.env.example` para `.env` e preencha com as chaves do seu projeto Supabase:
```bash
cp .env.example .env
```

### 3. Configurar o banco de dados
Execute os scripts SQL disponíveis em [`supabase/sql/`](./supabase/sql) no SQL Editor do Supabase para criar as tabelas, colunas adicionais, políticas RLS e buckets de storage.

### 4. Rodar em desenvolvimento ou gerar build de produção
```bash
# Ambiente local (Vite)
npm run dev

# Verificação de tipos + build de produção + geração do Service Worker
npm run build

# Lint (Oxlint)
npm run lint
```

---

## 👨‍💻 Autor

Desenvolvido por **Robert Andrade**.
