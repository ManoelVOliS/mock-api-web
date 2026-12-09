# Dia 1 — Setup, Motor de Mock API e MVP Funcional

## Objetivo do Dia 1
Estruturar o projeto **MockAPI Studio** do zero e entregar um MVP completo onde é possível criar projetos, configurar endpoints JSON fake, receber uma URL pública funcional com CORS liberado, testar diretamente na interface e visualizar logs das requisições.

---

## Stack Escolhida
- **Framework Full-stack:** Next.js 16 (App Router + Turbopack) com TypeScript
- **Estilização:** Tailwind CSS v4 (dark mode dev-tool) + `lucide-react`
- **Banco de Dados:** SQLite local (`file:local.db`) via `@libsql/client` + Drizzle ORM (`drizzle-orm` / `drizzle-kit`)
- **IDs curtos:** `nanoid`

---

## Arquitetura e Arquivos Criados

| Arquivo | Responsabilidade |
| :--- | :--- |
| `drizzle.config.ts` | Configuração do Drizzle Kit apontando para `src/db/schema.ts` e SQLite (`local.db`) |
| `src/db/schema.ts` | Definição das tabelas `projects`, `endpoints` e `request_logs` |
| `src/db/index.ts` | Cliente LibSQL/Drizzle e função `ensureDb()` para criação automática das tabelas |
| `src/lib/path-matcher.ts` | Normalização de paths, matching de rotas dinâmicas (`:id`, `{id}`) e interpolação de variáveis de template |
| `src/app/api/projects/route.ts` | `GET` (lista projetos + seed automático do **Demo Store API**) e `POST` (cria projeto) |
| `src/app/api/projects/[projectId]/route.ts` | `GET` (detalhes, endpoints e últimos 30 logs), `PATCH` e `DELETE` |
| `src/app/api/projects/[projectId]/endpoints/route.ts` | `GET` e `POST` para endpoints de um projeto |
| `src/app/api/endpoints/[endpointId]/route.ts` | `PATCH` e `DELETE` de um endpoint específico |
| `src/app/api/m/[projectId]/[[...slug]]/route.ts` | **Motor de Mock API** — recebe chamadas externas, aplica delay, renderiza templates, retorna CORS/headers e grava log |
| `src/components/MockStudio.tsx` | Interface principal (3 colunas): Projetos/Endpoints, Editor JSON/Headers/Snippets e Testador/Logs |
| `src/app/layout.tsx` e `src/app/page.tsx` | Layout dark mode e página inicial renderizando o `MockStudio` |

---

## Modelagem do Banco de Dados (SQLite)

1. **`projects`**
   - `id` (PK, nanoid de 8 caracteres), `name`, `description`, `created_at`
2. **`endpoints`**
   - `id` (PK), `project_id` (FK → `projects.id` com cascade), `method`, `path`, `status_code`, `delay_ms`, `headers_json`, `response_body`, `enabled`, `created_at`, `updated_at`
3. **`request_logs`**
   - `id` (PK), `project_id` (FK → `projects.id`), `endpoint_id` (FK → `endpoints.id`), `method`, `path`, `status_code`, `duration_ms`, `request_headers_json`, `request_body`, `query_json`, `created_at`

---

## Funcionalidades Entregues no Dia 1

### 1. Motor de Mock API (`/api/m/:projectId/*`)
- Suporte a `GET`, `POST`, `PUT`, `PATCH`, `DELETE` e `OPTIONS`.
- **CORS liberado por padrão** (`Access-Control-Allow-Origin: *`).
- **Rotas dinâmicas:** prioriza match exato e faz fallback para parâmetros como `/products/:id`.
- **Variáveis dinâmicas no JSON de resposta:**
  - `{{uuid}}` — gera um UUID v4 a cada requisição
  - `{{isoDate}}` — data/hora atual em ISO-8601
  - `{{timestamp}}` — timestamp em milissegundos
  - `{{param.<nome>}}` — valor capturado de parâmetro da rota (ex.: `:id`)
  - `{{query.<nome>}}` — valor capturado da query string
- **Simulação de latência:** atraso configurável de `0ms` até `10000ms`.
- **Headers customizados:** injetados dinamicamente a partir do JSON de headers do endpoint.
- **Log automático:** toda requisição (inclusive 404) é gravada em `request_logs` com tempo de resposta.

### 2. Interface MockAPI Studio
- **Seed automático:** na primeira abertura, cria o projeto **Demo Store API** com 3 endpoints prontos (`GET /products`, `GET /products/:id`, `POST /products`).
- **Gerenciamento de projetos e endpoints:** criar projetos, alternar entre eles, criar/editar/ativar/desativar/excluir endpoints.
- **Editor JSON:** validação em tempo real, botão **Formatar** e chips clicáveis das variáveis de template.
- **Snippets prontos:** gera automaticamente comandos `cURL` e `JavaScript (fetch)` com a URL do endpoint.
- **Testador embutido (mini-Postman):** permite substituir parâmetros da rota (ex.: `/products/123`), enviar body JSON em `POST/PUT/PATCH` e ver status HTTP, latência (`ms`) e resposta formatada.
- **Aba de Logs:** exibe o histórico recente de chamadas recebidas no projeto.

---

## Validação
- `npm run build` executado com sucesso (compilação Turbopack + checagem TypeScript sem erros).
- Servidor de desenvolvimento validado em `http://localhost:3000`.

---

## Como Rodar Localmente
```bash
npm install
npm run dev
```
Acesse `http://localhost:3000`. O banco SQLite (`local.db`) e o projeto de demonstração são inicializados automaticamente na primeira requisição.

---

## Próximos Passos (Dia 2)
- [ ] Integração com **Faker.js** para dados realistas e geração de arrays dinâmicos.
- [ ] **Regras condicionais** por header ou query param (ex.: retornar `401` sem `Authorization`).
- [ ] **Request Inspector detalhado** ao clicar em um log (inspecionar headers, query params e body enviados).
