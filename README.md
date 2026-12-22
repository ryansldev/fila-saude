# fila-saude

Vamos tornar a espera nos postos de saúde mais tranquila? 💙

Monorepo com a API (Fastify), o frontend (Next.js) e pacotes compartilhados. O gerenciamento de tarefas é feito com [Turborepo](https://turbo.build/).

## Estrutura do projeto

```
fila-saude/
├── apps/
│   ├── api/           # API REST (Fastify + Drizzle + PostgreSQL)
│   ├── painel/        # Painel da equipe e estação de chamada (Next.js)
│   ├── mobile/        # App do paciente (Expo + Expo Router)
│   └── web/           # Landing (Next.js + React + Tailwind CSS)
└── packages/
    ├── domain/        # Regras de domínio puras (@fila-saude/domain)
    └── schemas/       # Schemas Zod compartilhados (@fila-saude/schemas)
```

## Pré-requisitos

- [Node.js](https://nodejs.org/) >= 24.x
- [Docker](https://www.docker.com/) (para o PostgreSQL local)
- npm 11.x (gerenciado via `packageManager` no `package.json` raiz)

## Configuração

### 1. Instalar dependências

```bash
npm install
```

### 2. Variáveis de ambiente

A API carrega variáveis a partir de arquivos `.env.{NODE_ENV}` em `apps/api/`. Crie ou ajuste os arquivos conforme o ambiente:

| Arquivo              | Uso                          |
| -------------------- | ---------------------------- |
| `.env.development`   | Desenvolvimento local        |
| `.env.test`          | Testes de integração         |

Variáveis obrigatórias:

| Variável             | Descrição                              |
| -------------------- | -------------------------------------- |
| `POSTGRES_USER`      | Usuário do PostgreSQL                  |
| `POSTGRES_PASSWORD`  | Senha do PostgreSQL                    |
| `POSTGRES_DB`        | Nome do banco de dados                 |
| `POSTGRES_PORT`      | Porta do PostgreSQL                    |
| `POSTGRES_HOST`      | Host do PostgreSQL                     |
| `DATABASE_URL`       | URL de conexão completa                |

Exemplo (`apps/api/.env.development` e `apps/api/.env.test`):

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=fila_central
POSTGRES_PORT=5432
POSTGRES_HOST=localhost
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fila_central
TENANT_DATABASE_URL_TEMPLATE=postgresql://postgres:postgres@localhost:5432/{database}
TENANT_BASE_DOMAIN=localhost
TENANT_MODE=multi
CENTRAL_URL=http://localhost:3333
MAILER=database
TENANT_CACHE_TTL_MS=60000
AUTH_JWT_TTL=15m
PANEL_ORIGIN_TEMPLATE=http://{slug}.localhost:3000
```

**Em produção, atrás de um proxy reverso** (Caddy, nginx), defina `TRUSTED_PROXIES` com o IP ou a faixa do proxy, separados por vírgula (ex.: `TRUSTED_PROXIES=loopback` para o proxy na mesma máquina; também valem `127.0.0.1`, `10.0.0.0/8`, `linklocal` e `uniquelocal`). Sem isso, a API vê todo mundo com o IP do proxy, e o limite de tentativas vale para todos juntos. Vazio (padrão), vale o IP da conexão e o `X-Forwarded-For` é ignorado.

**Captcha (Cloudflare Turnstile, AD-062):** `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` na API, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` no painel e `EXPO_PUBLIC_TURNSTILE_SITE_KEY` no app. Sem elas, valem as chaves de teste da Cloudflare (sempre passam); em produção, a API não sobe com as de teste.

**Fotos de documento (AD-111):** `DOCUMENT_KEY` na API cifra a foto do pré-cadastro. Gere com `openssl rand -hex 32` e guarde no cofre: sem ela, as fotos ainda não conferidas não abrem. Em desenvolvimento vale uma chave de teste, que a produção recusa.

`POSTGRES_DB` é o banco central (`fila_central`); cada município tem o próprio banco `fila_t_<slug>`, cuja URL sai de `TENANT_DATABASE_URL_TEMPLATE`.

### 3. Subir o banco de dados

```bash
npm run services:up
```

Isso inicia um container PostgreSQL 18 via Docker Compose (`apps/api/infra/compose.yml`).

Ao rodar `npm run dev`, `npm run dev -w @fila-saude/api` ou `npm test`, o PostgreSQL é iniciado automaticamente.

### 4. Aplicar as migrations

```bash
npm run db:migrate   # cria fila_central se faltar, migra o central e todos os municípios
```

Um município que falhar fica com `migracao_erro` no central e o comando sai com código 1; rodar de novo retoma.

Os testes (`npm test`) criam e migram `fila_central` sozinhos.

## Desenvolvimento

Inicia a API e o frontend em paralelo:

```bash
npm run dev
```

| Serviço  | URL                     |
| -------- | ----------------------- |
| API      | http://localhost:3333   |
| Frontend | http://localhost:3000   |

Para rodar apenas um workspace:

```bash
npm run dev -w @fila-saude/api
npm run dev -w @fila-saude/web
```

### App do paciente (Expo)

```bash
EXPO_PUBLIC_API_URL=http://<ip-da-maquina>:3333 npm run dev:mobile
```

Abra no Expo Go (ou num emulador). No emulador Android, use `http://10.0.2.2:3333`. O roteiro completo da v0.1 está em [`.specs/features/mvp-filas/roteiro-v01.md`](.specs/features/mvp-filas/roteiro-v01.md).

## API

### Endpoints

#### `GET /v1/status`

Retorna o status da API e das dependências (banco de dados). A resposta é validada pelo schema compartilhado em `@fila-saude/schemas/status`.

**Resposta de exemplo:**

```json
{
  "updated_at": "2026-06-26T12:00:00.000Z",
  "dependencies": {
    "database": {
      "version": "18.4",
      "connections": {
        "max": 100,
        "total": 1,
        "idle": 0,
        "waiting": 0
      }
    }
  }
}
```

As rotas são carregadas automaticamente pelo `@fastify/autoload` a partir de `apps/api/routes/`.

## Testes

Os testes de integração sobem o PostgreSQL, iniciam a API e executam o Vitest automaticamente:

```bash
npm test
```

Outros comandos:

```bash
npm run test:watch     # modo watch
npm run test:coverage  # cobertura de código
```

## Scripts disponíveis

| Script              | Descrição                                      |
| ------------------- | ---------------------------------------------- |
| `dev`               | Inicia todos os apps em modo desenvolvimento   |
| `build`             | Build de produção                              |
| `lint`              | Verifica lint em todos os workspaces           |
| `lint:fix`          | Corrige problemas de lint                      |
| `format`            | Formata o código (Biome)                       |
| `test`              | Sobe serviços, API e executa testes da API     |
| `test:watch`        | Testes em modo watch                           |
| `test:coverage`     | Testes com cobertura de código                 |
| `services:up`       | Sobe o PostgreSQL via Docker                   |
| `services:stop`     | Para os containers                             |
| `services:down`     | Remove os containers                           |
| `db:generate:central`   | Gera migrations do banco central           |
| `db:generate:municipal` | Gera migrations dos bancos dos municípios  |
| `db:migrate`            | Migra o central e todos os municípios      |
| `db:migrate:central`    | Aplica migrations no banco central         |
| `commit`            | Commit interativo com Commitizen               |

## CI

Em pull requests, o GitHub Actions executa:

- **Linting** — `npm run lint` (Biome) e validação de mensagens de commit (Commitlint)
- **Testes** — `npm run test` (Vitest com PostgreSQL via Docker)

## Stack

| Camada     | Tecnologias                                      |
| ---------- | ------------------------------------------------ |
| API        | Fastify, Drizzle ORM, PostgreSQL, Zod, Vitest    |
| Frontend   | Next.js 16, React 19, Tailwind CSS 4             |
| Monorepo   | Turborepo, npm workspaces                        |
| Qualidade  | Biome, Husky, Commitlint, Commitizen             |

## Licença

[AGPL-3.0](LICENSE). O código é aberto; a central, o app publicado e a marca "Fila Saúde" são operados pela empresa, e cada município contrata o serviço. Versões até o commit `687d0d9` foram publicadas sob MIT.
