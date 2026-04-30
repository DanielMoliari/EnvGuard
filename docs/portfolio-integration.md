# EnvGuard — Portfolio Integration Guide

Tudo que você precisa para registrar o EnvGuard no portfolio site.  
Estrutura: case study slides → i18n dictionary → screenshots guide.

---

## 1. CASE STUDY SLIDES

### Slide 1 — Overview

**Título:** EnvGuard  
**Tagline:** Encrypted environment variables, self-hosted.

**Screenshot principal:** dashboard principal mostrando a lista de projetos  
→ ver seção de screenshots: `01-dashboard-projects.png`

**O que é (2 frases):**

> EnvGuard is an open-source, self-hostable manager for encrypted environment variables — a direct alternative to Doppler and Infisical that keeps your secrets on your own infrastructure.  
> Every secret value is encrypted with AES-256-GCM before reaching the database, access is role-controlled per project, and a CLI syncs secrets into any dev or CI environment with a single command.

**PT:**

> EnvGuard é um gerenciador open-source de variáveis de ambiente criptografadas para times de desenvolvimento — uma alternativa ao Doppler e ao Infisical que mantém seus secrets na sua própria infraestrutura.  
> Cada valor é cifrado com AES-256-GCM antes de tocar o banco, o acesso é controlado por papel por projeto, e um CLI sincroniza os secrets em qualquer ambiente de dev ou CI com um único comando.

**Badges para exibir:**

```
TypeScript · Node.js · React · PostgreSQL · AES-256-GCM · Self-hosted · MIT
```

---

### Slide 2 — Problem

**O problema central:**

> Most dev teams share secrets the wrong way.

As três formas mais comuns — e por que cada uma é um risco real:

| Forma | Risco |
|---|---|
| `.env` no repositório Git | O histórico é permanente. Um único `git push` expõe credentials para todo clone e todo runner de CI que já tocou o repo. |
| Slack / e-mail / Notion | Secrets vivem em logs de busca, notificações mobile, integrações de terceiros. Nenhum deles está dentro do seu perímetro de segurança. |
| Arquivo compartilhado (Google Doc, 1Password notes) | Sem auditoria, sem revogação granular. Quando alguém sai da empresa, você não sabe o que ele viu e precisa rodar todos os credentials — se fizer. |

**Quem tem esse problema:**

Times de 2 a 50 engenheiros que já saíram da fase *".env no Google Doc"* mas acham o overhead operacional do HashiCorp Vault excessivo para a escala deles.

**Por que as alternativas não servem:**

- **Doppler** — SaaS puro, sem opção de self-host. Seus credentials saem da sua infra.
- **HashiCorp Vault** — Poderoso, mas exige engenheiro dedicado de secrets-ops, unsealing manual, políticas HCL. Setup real leva dias.
- **Infisical** — O mais próximo: open-source, self-hostable. Não tem share links como primitiva de primeira classe, e o overhead de deploy é maior que o EnvGuard.

**O que o EnvGuard resolve que nenhum deles faz:**

Share links com controle multi-camada — URL + PIN + expiração + limite de acessos — que permite compartilhar secrets de um ambiente com qualquer pessoa, sem exigir conta, sem comprometer o ambiente inteiro.

---

### Slide 3 — Reasoning

#### Por que essa stack?

**Node.js + TypeScript strict**

O time já vive em Node. TypeScript strict mode (`noUncheckedIndexedAccess`, `strictNullChecks`, `noImplicitAny`) elimina classes inteiras de bugs antes de ir para runtime — crítico em código que lida com criptografia e autenticação, onde um `undefined` em lugar errado pode silenciosamente corromper dados ou contornar uma verificação.

**Express 4 (não NestJS, não Fastify)**

Express tem overhead zero de abstração. Para ~20 endpoints com middleware chain determinístico, qualquer framework mais opinionated adicionaria custo (curva de aprendizado, decorators, DI container) sem benefício mensurável. Se a API crescer para 50+ endpoints com módulos complexos, a migração para Fastify é natural — as interfaces de handler são compatíveis.

**Prisma 7 (não Drizzle, não TypeORM)**

Schema-first com type-safety end-to-end: o `schema.prisma` é a única fonte de verdade para o modelo de dados, os tipos TypeScript, e o histórico de migrations. `prisma migrate dev` cria arquivos auditáveis de SQL — o banco de dados tem um histórico de versões tão rastreável quanto o Git. TypeORM foi descartado por histórico documentado de tipos gerados incorretamente em queries complexas — inaceitável em modo strict.

**React 19 + Vite 6 (não Next.js)**

O dashboard fica atrás de autenticação — SEO não é requisito. Next.js com App Router adicionaria SSR e Server Components ao custo de complexidade real sem benefício. Vite com React Query para server state e shadcn/ui (Radix primitives) para componentes acessíveis é o setup com menor friction para um dashboard de ferramenta de produtividade.

#### Por que monorepo?

`web`, `api` e `cli` compartilham contexto mas têm ciclos de deploy independentes. O monorepo com pnpm workspaces permite:

- Executar `pnpm -r run build` para compilar tudo de uma vez em CI
- Compartilhar dependências como `zod` sem versões divergentes entre pacotes
- Um único `tsconfig.base.json` com strict settings aplicados uniformemente

**pnpm workspaces (não Turborepo/Nx):** para 3 pacotes sem interdependências de build complexas, Turborepo adicionaria configuração (`turbo.json`, `pipeline`) sem o benefício de cache remoto que justifica esse custo. O critério de migração é explícito: quando o projeto tiver 8+ pacotes com builds interdependentes, Turborepo é a adição correta.

#### Por que CLI separado?

O CLI resolve o caso de uso de CI/CD que o web dashboard não consegue: injetar secrets como variáveis de ambiente em um pipeline não-interativo. Um GitHub Actions workflow que faz `envguard pull --env production --output .env` antes de rodar os testes não precisa abrir um browser.

O CLI autentica exclusivamente via PAT (Personal Access Token) — sem senha armazenada localmente, com revogação independente de qualquer sessão web. O config file vive em `~/.envguard/config.json` com permissão `0o600`.

#### Trade-offs aceitos

| Decisão | Trade-off aceito |
|---|---|
| AES-256-GCM na aplicação (não pgcrypto) | Criptografia vive no código TypeScript, não no banco. Ganho: testável sem Postgres, portável para qualquer host. Se o servidor for comprometido, o atacante tem acesso às queries de descriptografia de qualquer forma. |
| `pbkdf2Sync` (não async) | Bloqueia o event loop durante derivação de chave. Impacto negligenciável para < 10K usuários simultâneos. Conhecido bottleneck de Tier 1 documentado. |
| Refresh token hash (SHA-256, não bcrypt) | Tokens de 256 bits de entropia não precisam de bcrypt — são irredutíveis por força bruta. SHA-256 é O(1) vs O(custo bcrypt). Correto aqui porque a entropia vem do `randomBytes(32)`, não de uma senha humana. |
| pnpm workspaces sem `packages/shared` | Tipos de resposta da API duplicados entre `api` e `cli`. Custo conhecido, correção planejada para o próximo milestone. |

---

### Slide 4 — Architecture

**Diagrama simplificado (texto — renderizar como SVG ou ASCII no portfolio):**

```
┌──────────────┐     Bearer JWT      ┌─────────────────────────────┐
│  Browser SPA │ ──────────────────► │                             │
│  React + Vite│                     │        Express API          │
└──────────────┘                     │        :3000                │
                                     │                             │
┌──────────────┐     Bearer PAT      │  helmet → cors → rateLimit  │
│  CLI binary  │ ──────────────────► │  → authenticate → rbac      │
│  Commander   │                     │  → controller → service     │
└──────────────┘                     │                             │
                                     └──────────────┬──────────────┘
                                                    │  Prisma ORM
                          ┌─────────────────────────┴──────────────┐
                          │                                         │
                   ┌──────┴──────┐                         ┌───────┴──────┐
                   │ PostgreSQL  │                         │   Redis 7    │
                   │     16      │                         │ rate limits  │
                   │ (encrypted  │                         └──────────────┘
                   │  secrets)   │
                   └─────────────┘
```

**Fluxo principal em 3 steps (criar um secret):**

```
1. POST /secrets { key: "DATABASE_URL", value: "postgres://..." }
        │
        ▼
2. API: randomBytes(12) → IV
        AES-256-GCM(value, masterKey, IV) → { ciphertext, authTag }
        plaintext descartado
        │
        ▼
3. prisma.$transaction([
     secret.create({ key, encryptedValue: tag+cipher, iv }),
     secretVersion.create({ version: 1 })   // histórico atômico
   ])
   writeAuditLog({ action: "SECRET_CREATED", key })
```

**Princípio de design central:**

> O plaintext de um secret nunca persiste. O banco armazena apenas ciphertext + IV. Sem a `MASTER_ENCRYPTION_KEY`, o banco é matematicamente inútil para um atacante.

---

### Slide 5 — Gallery

Screenshots necessários (detalhes completos na seção 3):

| # | Arquivo | O que mostra |
|---|---|---|
| 01 | `01-dashboard-projects.png` | Dashboard com lista de projetos e ambientes (dev/staging/prod) |
| 02 | `02-secrets-editor.png` | Editor de secrets com valores mascarados e toggle de visibilidade |
| 03 | `03-diff-view.png` | Diff view comparando dev vs production (chaves diferentes destacadas) |
| 04 | `04-share-link.png` | Modal de criação de share link com campos PIN, expiração e max-usos |
| 05 | `05-cli-terminal.png` | Terminal rodando `envguard pull --env production`, exibindo diff e confirmação |
| 06 | `06-audit-log.png` | Audit log com filtro por ação (SECRET_UPDATED) e tabela de eventos |

---

### Slide 6 — Lessons

#### 3 decisões difíceis e o que aprendi

**Decisão 1 — Design do refresh token (3 iterações)**

Comecei com JWT stateless puro: zero estado no banco, sem revogação possível. Se o token vazar, o atacante tem acesso até expirar. Inaceitável para uma ferramenta de segurança.

Segunda tentativa: token raw no banco. Agora é revogável — mas um database dump expõe todos os tokens ativos sem precisar comprometer a aplicação.

Design final: `SHA-256(raw)` no banco, raw retornado uma vez ao cliente. Database dump = hashes inúteis. Validação em O(1). Rotação detecta replay: se um token com `revokedAt` aparecer novamente, a cadeia inteira é invalidada.

**A lição:** decisões de segurança se compõem. Modelar os threat scenarios antes de implementar, não durante o code review.

**Decisão 2 — AES-256-GCM na aplicação vs pgcrypto no banco**

pgcrypto mantém a criptografia fora do código TypeScript. Mas: requer extensão nem sempre disponível em hosts managed, torna os testes dependentes de um Postgres real, e não muda o threat model real — se o servidor está comprometido, o atacante tem acesso às queries de descriptografia de qualquer forma.

AES-256-GCM no Node.js é testável em isolamento, portável, e dá controle total sobre o formato de armazenamento (authTag + ciphertext + IV separado). O que eu faria diferente: abstrair por trás de uma interface `EncryptionProvider` desde o dia 1, não uma função importada diretamente.

**Decisão 3 — Feature-sliced vs layered architecture**

Comecei com camadas clássicas (`controllers/`, `services/`, `routes/`). Mudei para feature-sliced depois de perceber que cada mudança em "secrets" exigia editar 4 arquivos em 4 pastas diferentes simultaneamente. Com feature-sliced, `features/secrets/` tem tudo — router, controller, service, validation. O diff de PR conta a história completa da feature.

O custo real de feature-sliced: a disciplina de saber o que vai em `features/`, `lib/` (utilities puras), ou `middleware/` (cross-cutting). Sem esse critério explícito, a organização se desfaz.

#### O que eu faria diferente

- **`packages/shared` antes da primeira feature.** O tipo `Secret` está duplicado entre `api` e `cli`. 15 minutos para criar o package no dia 1 vs meses sincronizando manualmente.
- **E2E tests com supertest desde o sprint 1.** `request(app).post('/auth/login').send({}).expect(200)` é literalmente 5 linhas. Sem isso, a confiança em refactorings é baseada em intuição.
- **OpenAPI spec-first.** Implementei, depois documentei. A spec resultante descreve o que existe, não o que deveria existir. Invertendo a ordem, os contratos de API ficam claros antes de qualquer código.

#### Próximos passos

- **WebAuthn / OIDC** — login passwordless e SSO corporativo (Google, Okta)
- **Secret versioning UI** — o backend tem `SecretVersion`, o dashboard não expõe histórico nem rollback com 1 clique ainda
- **Terraform provider** — `envguard_secret` como resource, secrets como Infrastructure as Code
- **VS Code extension** — injetar secrets no terminal integrado, tornando o CLI invisível para o developer experience do dia a dia

---

## 2. TEXTOS PRO DICIONÁRIO i18n

Pronto para colar no seu objeto de traduções. Adapte as chaves ao esquema do seu portfolio.

### Português (pt-BR)

```json
{
  "projects": {
    "envguard": {
      "title": "EnvGuard",
      "tagline": "Variáveis de ambiente criptografadas, self-hosted",
      "desc": "Gerenciador open-source de secrets para times de desenvolvimento. Cada valor é cifrado com AES-256-GCM antes de tocar o banco — sem depender de infraestrutura de terceiros.",
      "desc_short": "Alternativa self-hostable ao Doppler e Infisical, com CLI, RBAC e share links com PIN.",
      "stack": [
        "TypeScript",
        "Node.js",
        "Express",
        "React 19",
        "Vite",
        "Prisma 7",
        "PostgreSQL",
        "Redis",
        "pnpm Workspaces"
      ],
      "why": [
        {
          "label": "AES-256-GCM sem dependências",
          "body": "Criptografia autenticada via módulo nativo do Node.js. Confidencialidade + integridade em uma única primitiva. Cada secret recebe um IV aleatório de 96 bits — dois valores idênticos produzem ciphertexts diferentes."
        },
        {
          "label": "Refresh token rotation com detecção de roubo",
          "body": "Hash SHA-256 no banco, raw token retornado uma única vez. Se um token já rotacionado aparecer novamente, a cadeia inteira é invalidada — janela de ataque eliminada mesmo em caso de vazamento."
        },
        {
          "label": "Feature-sliced architecture",
          "body": "Cada feature (auth, secrets, share) agrupa router, controller, service e schema Zod em uma pasta. Mudanças em uma feature ficam contidas em um único diff. Onboarding sem mapa de dependências."
        },
        {
          "label": "Share links como primitiva de primeira classe",
          "body": "Compartilhe um ambiente com qualquer pessoa — sem conta, com PIN opcional, expiração por tempo e limite de acessos. Nenhum concorrente direto oferece os quatro controles simultaneamente."
        }
      ],
      "type": "fullstack",
      "status": "in-progress",
      "repo": "https://github.com/SEU_USER/envguard",
      "demo": null
    }
  }
}
```

### English (en)

```json
{
  "projects": {
    "envguard": {
      "title": "EnvGuard",
      "tagline": "Encrypted environment variables, self-hosted",
      "desc": "Open-source secrets manager for development teams. Every value is encrypted with AES-256-GCM before reaching the database — no dependency on third-party infrastructure.",
      "desc_short": "Self-hostable alternative to Doppler and Infisical, with CLI, RBAC, and PIN-protected share links.",
      "stack": [
        "TypeScript",
        "Node.js",
        "Express",
        "React 19",
        "Vite",
        "Prisma 7",
        "PostgreSQL",
        "Redis",
        "pnpm Workspaces"
      ],
      "why": [
        {
          "label": "AES-256-GCM with zero external dependencies",
          "body": "Authenticated encryption via Node.js's built-in crypto module. Confidentiality + integrity in a single primitive. Each secret gets a random 96-bit IV — two identical values produce different ciphertexts."
        },
        {
          "label": "Refresh token rotation with theft detection",
          "body": "SHA-256 hash stored in the database, raw token returned exactly once. If a rotated token is presented again, the entire session chain is invalidated — attack window eliminated even if a token leaks."
        },
        {
          "label": "Feature-sliced architecture",
          "body": "Each feature (auth, secrets, share) co-locates router, controller, service, and Zod schema in one folder. Changes to a feature are contained in a single diff. New contributors navigate by domain, not by layer."
        },
        {
          "label": "Share links as a first-class primitive",
          "body": "Share an environment with anyone — no account required, optional PIN, time expiry, and access count limit. No direct competitor offers all four controls simultaneously."
        }
      ],
      "type": "fullstack",
      "status": "in-progress",
      "repo": "https://github.com/SEU_USER/envguard",
      "demo": null
    }
  }
}
```

---

## 3. SCREENSHOTS GUIDE

### Especificações gerais

| Parâmetro | Valor |
|---|---|
| Resolução | **1280 × 720** (16:9) |
| Modo | Dark (`#0f0f10` background) |
| Escala de viewport | 1× (não retina, evita @2x) |
| Formato | PNG, compressão lossless |
| Cursor | Oculto (exceto screenshots de hover states) |
| Barra de endereço | Oculta (screenshot da área da aplicação apenas) |

Dados de exemplo a usar em todos os screenshots (consistência visual):

```
Time: Acme Corp
Projetos: my-saas-app, mobile-backend, data-pipeline
Usuários visíveis: Daniel M. (você), Ana Silva, Bruno Costa
Ambientes: development, staging, production
```

---

### 01 — Dashboard (Projetos)

**Arquivo:** `01-dashboard-projects.png`  
**Slide:** Overview, Gallery

**O que mostrar:**
- Sidebar esquerda com os 3 projetos listados, `my-saas-app` selecionado
- Área principal com tabs dos ambientes: `development` | `staging` | `production`
- `production` selecionado, mostrando uma lista de 6–8 secrets com valores mascarados (`••••••••`)
- Header com nome do time "Acme Corp" e avatar do usuário
- Badge de contagem de secrets: "8 secrets"

**Secrets a exibir (chaves visíveis, valores mascarados):**
```
DATABASE_URL          ••••••••••••••••••
REDIS_URL             ••••••••••••••••••
JWT_SECRET            ••••••••••••••••••
MASTER_ENCRYPTION_KEY ••••••••••••••••••
SMTP_HOST             ••••••••••••••••••
STRIPE_SECRET_KEY     ••••••••••••••••••
SENTRY_DSN            ••••••••••••••••••
AWS_ACCESS_KEY_ID     ••••••••••••••••••
```

**Estado da UI:**
- Botão "+ Add Secret" visível no canto superior direito da lista
- Ícone de "copy" e "eye" visível no hover da primeira linha (estado hover capturado)

---

### 02 — Editor de Secrets (com toggle de visibilidade)

**Arquivo:** `02-secrets-editor.png`  
**Slide:** Gallery

**O que mostrar:**
- A mesma lista do screenshot 01, mas com `DATABASE_URL` expandido/em modo de edição
- O valor está **visível** (toggle de eye clicado): `postgres://dbuser:s3cr3tpass@db.acme.com:5432/saas_prod`
- Campo de edição inline com botão "Save" e "Cancel"
- O restante dos secrets ainda mascarados
- Tag de versão visível: `v3` ao lado da chave `DATABASE_URL`
- "Last updated by Daniel M. · 2 days ago" como metadata

**Detalhe importante:**  
O ícone de eye deve estar no estado "aberto" (visível) apenas para essa linha. Os demais no estado "fechado" (mascarado). Isso comunica o toggle sem precisar de texto.

---

### 03 — Diff View (dev vs production)

**Arquivo:** `03-diff-view.png`  
**Slide:** Gallery

**O que mostrar:**
- Duas colunas: `development` (esquerda) vs `production` (direita)
- Destacar as diferenças com cores:
  - Verde: chave existe em `production` mas não em `development` (ex: `SENTRY_DSN`)
  - Vermelho/laranja: chave existe em `development` mas não em `production` (ex: `DEBUG_MODE`, `SEED_DATABASE`)
  - Amarelo/neutro: chave existe em ambos mas com valor diferente (ex: `DATABASE_URL` — valores mascarados, mas ícone de "differs" visível)

**Dados sugeridos:**

```
development                   production
──────────────────────────────────────────────
DATABASE_URL      ≠ ●         DATABASE_URL
REDIS_URL         = ●         REDIS_URL
JWT_SECRET        = ●         JWT_SECRET
DEBUG_MODE        ✗            ── (ausente)
SEED_DATABASE     ✗            ── (ausente)
──  (ausente)      ✗          SENTRY_DSN
──  (ausente)      ✗          NEW_RELIC_KEY
```

**Resumo no topo:** "2 chaves ausentes em production · 2 chaves ausentes em development · 1 valor diferente"

---

### 04 — Share Link (modal de criação)

**Arquivo:** `04-share-link.png`  
**Slide:** Gallery

**O que mostrar:**
- Modal sobreposto ao dashboard (fundo ligeiramente escurecido)
- Título: "Create Share Link"
- Subtítulo: "production · my-saas-app"
- Formulário com campos:
  - PIN (opcional): input com valor preenchido `****` (4 dígitos mascarados)
  - Expira em: dropdown com `24 hours` selecionado
  - Máximo de acessos: input com valor `3`
- Botão "Generate Link" em destaque (cor accent `#5e6ad2`)
- Aviso em pequeno abaixo: "Anyone with this link can read all secrets in this environment."

**Estado alternativo (segundo screenshot se quiser):** modal mostrando o link já gerado com botão "Copy Link" e os detalhes do link criado.

---

### 05 — CLI no Terminal

**Arquivo:** `05-cli-terminal.png`  
**Slide:** Gallery

**Terminal a usar:** iTerm2 ou Warp em dark mode, fonte JetBrains Mono ou Fira Code, tamanho 14px.  
**Largura:** ~100 colunas visíveis.

**Output a simular** (capturar exatamente esse output):

```
$ envguard pull --project my-saas-app --env production --output .env

  EnvGuard  Acme Corp · my-saas-app · production

  Fetching secrets...

  + SENTRY_DSN          (new)
  + NEW_RELIC_KEY        (new)
  ~ DATABASE_URL         (changed)
  · REDIS_URL            (unchanged)
  · JWT_SECRET           (unchanged)
  · MASTER_ENCRYPTION_KEY (unchanged)
  · SMTP_HOST            (unchanged)
  · STRIPE_SECRET_KEY    (unchanged)
  · AWS_ACCESS_KEY_ID    (unchanged)

  ✓  Wrote 9 secrets to .env  (mode 0600)
  ✓  2 added · 1 changed · 6 unchanged

$
```

**Detalhe:** o cursor piscante deve estar visível após o prompt final `$`. Capturar o frame com cursor visível.

**Cores sugeridas para o output:**
- `+` em verde (`#4ade80`)
- `~` em amarelo (`#fbbf24`)
- `·` em cinza (`#475569`)
- `✓` em verde
- Linha de summary em branco

---

### 06 — Audit Log

**Arquivo:** `06-audit-log.png`  
**Slide:** Gallery

**O que mostrar:**
- Página de audit log com filtro `Action: SECRET_UPDATED` aplicado (chip de filtro visível)
- Tabela com 6–8 entradas, ordenadas por data decrescente

**Dados da tabela:**

| Timestamp | User | Action | Resource | IP |
|---|---|---|---|---|
| hoje · 14:32 | Daniel M. | SECRET_UPDATED | DATABASE_URL · production | 177.x.x.x |
| hoje · 11:07 | Ana Silva | SECRET_CREATED | SENTRY_DSN · production | 192.x.x.x |
| ontem · 18:45 | Daniel M. | SECRET_UPDATED | REDIS_URL · staging | 177.x.x.x |
| ontem · 16:20 | Bruno Costa | SECRET_DELETED | DEBUG_MODE · development | 200.x.x.x |
| 3 dias atrás · 09:15 | Ana Silva | SECRET_UPDATED | JWT_SECRET · production | 192.x.x.x |
| 3 dias atrás · 08:50 | Daniel M. | SECRET_CREATED | NEW_RELIC_KEY · production | 177.x.x.x |

**UI:**
- Tags coloridas para cada action: `SECRET_UPDATED` em amarelo, `SECRET_CREATED` em verde, `SECRET_DELETED` em vermelho
- Paginação visível no rodapé: "Showing 1–6 of 6 events"
- Filtro ativo como chip removível no topo da tabela

---

### Ordem de captura sugerida

Capture nessa ordem para manter consistência de estado da aplicação:

1. `06-audit-log.png` — estado final com dados preenchidos
2. `01-dashboard-projects.png` — vista principal
3. `02-secrets-editor.png` — hover + expand em `DATABASE_URL`
4. `03-diff-view.png` — comparação de ambientes
5. `04-share-link.png` — modal sobre o dashboard
6. `05-cli-terminal.png` — terminal separado, capturarar por último

### Ferramenta recomendada

**macOS:** `screencapture -x` (sem som) ou Cleanshot X com padding=0 e shadow=none  
**Crop:** se o browser incluir barra de endereço, recortar antes de exportar  
**Compressão:** `pngcrush` ou `optipng -o7` depois da captura para reduzir o peso sem perda

```bash
# Batch compress após capturar
for f in docs/screenshots/*.png; do
  optipng -o7 "$f"
done
```

---

## Checklist de integração

- [ ] Screenshots capturados (6 arquivos em `docs/screenshots/`)
- [ ] Textos i18n colados no dictionary do portfolio (`pt-BR` e `en`)
- [ ] Slide 1 (Overview) com screenshot `01-dashboard-projects.png`
- [ ] Slide 2 (Problem) revisado
- [ ] Slide 3 (Reasoning) revisado
- [ ] Slide 4 (Architecture) com diagrama renderizado no componente correto
- [ ] Slide 5 (Gallery) com 6 screenshots linkados
- [ ] Slide 6 (Lessons) revisado
- [ ] URL do repo (`SEU_USER` substituído pelo username correto)
- [ ] `demo` URL atualizado quando o deploy estiver disponível
