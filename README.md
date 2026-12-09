# MockAPI Studio

> Crie, simule, teste e documente endpoints JSON fake em segundos — **100% gratuito e open-source**.

![MockAPI Studio Preview](./public/preview.svg)

---

## Por que o MockAPI Studio?

Inspirado no melhor do **Mocki**, **Mockfly**, **Mockonline** e **Postman**, o **MockAPI Studio** reúne tudo o que times de frontend, mobile e QA precisam para desenvolver sem depender do backend — rodando localmente em **SQLite** (ou na nuvem gratuitamente via **Vercel + Turso**).

### Principais Funcionalidades

- **URLs públicas instantâneas (`/api/m/:projectId/*`):** suporte a `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, rotas dinâmicas (`:id`) e **CORS liberado por padrão**.
- **Dados Dinâmicos com Faker.js + `$repeat`:** use `{{uuid}}`, `{{isoDate}}`, `{{param.id}}`, `{{query.*}}`, `{{header.*}}` e qualquer expressão `{{faker.<modulo>.<metodo>}}`. Crie listas dinâmicas mantendo JSON válido com `{ "$repeat": 5, "$item": { ... } }`.
- **Regras Condicionais:** sobrescreva status HTTP e JSON de resposta conforme `header`, `query` ou `param` (`equals`, `not_equals`, `contains`, `exists`, `missing`).
- **Banco Fake Real (CRUD Stateful):** crie coleções persistentes no SQLite (`GET`, `GET /:id`, `POST`, `PUT/PATCH /:id`, `DELETE /:id` com `?search=` e `?limit=`).
- **Proxy Mode (Passthrough):** encaminhe rotas não mockadas para uma API real (com proteção SSRF contra hosts privados/loopback).
- **Chaos / Flaky Mode:** simule falhas aleatórias (`0–100%`) retornando `503 Service Unavailable` para testar retries no frontend.
- **Gerador Rápido de Recursos:** presets prontos (`Auth JWT`, `Users`, `Tasks`, `Orders`) e DSL local (`customers: name, email, city, active`) gerando 5 rotas REST em 1 clique.
- **Importação & Exportação:** importe **OpenAPI 3.x**, **Postman Collection v2.1** ou **JSON simples**; exporte backup `.mockapi.json`, especificação **OpenAPI 3.0.3 (Swagger)** ou coleção **`.bru` (formato Bruno / Git-friendly)**.
- **Testador de APIs Reais + Estilo Bruno:** teste mocks locais ou **qualquer API externa (`https://...`)** sem CORS via `/api/client-proxy`, com **Variáveis de Ambiente (`Env`)**, **Auth Helper (`Bearer` / `API Key`)**, **Asserts (`PASS`/`FAIL`)** e **Collection Runner (`Rodar Tudo`)**.
- **Webhooks & GraphQL Mock:** dispare callbacks `POST` assíncronos após responder um endpoint e roteie queries/mutations GraphQL em `POST /api/m/:projectId/graphql` por `operationName`.
- **Produtividade Frontend:** geração automática de **TypeScript `interface`** + **Zod Schema** na aba Snippets, **validação `422`** de campos obrigatórios e **Perfis Globais** (`Normal`, `3G Lento`, `Caos 30%`, `Offline 503`).
- **MCP Server Local (`mcp/server.mjs`):** conecte direto no **Cursor**, **Claude Code**, **VS Code** ou **Antigravity** para criar mocks por linguagem natural sem sair da IDE.
- **Guia Interativo Embutido:** clique em **Guia** na barra superior para consultar exemplos e configs copiáveis.

---

## Stack

- **Framework:** Next.js 16 (App Router + Turbopack) + TypeScript
- **UI & Motion:** Tailwind CSS v4 + `lucide-react` + `framer-motion`
- **Banco de Dados:** SQLite / LibSQL (`@libsql/client`) + Drizzle ORM
- **Dados Fake:** `@faker-js/faker`
- **MCP:** Node.js stdio JSON-RPC 2.0 (zero dependências extras)

---

## Como Rodar Localmente (100% Privado no seu PC)

### Opção 1 — Docker Compose (Recomendado)
Sobe o app em modo produção com banco SQLite salvo em `./data/mockapi.db` (persiste entre restarts):

```bash
git clone https://github.com/ManoelVOliS/mock-api-web.git
cd mock-api-web
docker compose up -d
```

Acesse **http://localhost:3000**.

### Opção 2 — Executável / CLI Nativo (`mockapi`)
Instala o comando `mockapi` globalmente no seu PC, salvando todos os dados em `~/.mockapi-studio/mockapi.db` (armazenamento local, zero nuvem) e abrindo o navegador automaticamente:

```bash
npm install
npm run build
npm link

# Agora basta rodar de qualquer pasta:
mockapi
# Ou em outra porta:
mockapi --port 4000
```

### Opção 3 — Modo Desenvolvimento
```bash
npm install
npm run dev
```

Abra **http://localhost:3000**. O banco SQLite e o projeto de exemplo (**Demo Store API**) são criados automaticamente na primeira abertura.

---

## Conectando o MCP Server na sua IDE

Veja o guia detalhado em [docs/MCP.md](./docs/MCP.md). Exemplo rápido para Cursor / Antigravity:

```json
{
  "mcpServers": {
    "mock-api-studio": {
      "command": "node",
      "args": ["/caminho/absoluto/para/mock-api-web/mcp/server.mjs"],
      "env": {
        "MOCK_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

---

## Deploy Gratuito (Vercel + Turso)

Como o projeto usa `@libsql/client`, basta criar um banco gratuito no [Turso](https://turso.tech/) e configurar duas variáveis de ambiente na Vercel:

```env
DATABASE_URL=libsql://seu-banco.turso.io
DATABASE_AUTH_TOKEN=seu-token-turso
```

