# Dia 3 — Import/Export, CRUD Stateful, Proxy, Gerador, OpenAPI, Chaos Mode e MCP

## Objetivo do Dia 3
Completar todos os diferenciais das referências (**Mocki**, **Mockfly**, **Mockonline** e **Postman**) mantendo **custo R$ 0** (100% local/SQLite, sem dependência de APIs pagas) e acabamento visual AAA.

---

## Funcionalidades Entregues
1. **Importação Rápida (`src/lib/importer.ts` + `/api/projects/[projectId]/import`):**
   - Detecção automática de **OpenAPI 3.x**, **Postman Collection v2.1** e **JSON simples**.
2. **Exportação de Backup e OpenAPI 3.0 (`/api/projects/[projectId]/openapi`):**
   - Exportação `.mockapi.json` completa (rotas, headers, delays, regras) e geração de `openapi.json` (OpenAPI 3.0.3) incluindo rotas mockadas e coleções CRUD.
3. **Banco Fake Real — CRUD Stateful (`src/lib/stateful-crud.ts` + `CollectionsPanel.tsx`):**
   - Tabelas `collections` e `collection_records` no SQLite liberando automaticamente `GET`, `GET /:id`, `POST`, `PUT/PATCH /:id` e `DELETE /:id` com `?search=` e `?limit=`.
4. **Proxy Mode / Passthrough + Proteção SSRF:**
   - Campo `proxy_target_url` no projeto encaminhando rotas não mockadas para uma API real com CORS liberado e bloqueio de hosts locais/privados (`localhost`, `127.x`, `10.x`, `192.168.x`, `169.254.x`).
5. **Gerador Rápido de Recursos (`src/lib/resource-generator.ts` + `/api/projects/[projectId]/generate`):**
   - Presets em 1 clique (`Auth JWT`, `Users`, `Tasks`, `Orders`) e DSL local (`customers: name, email, company, city, active`) com inferência automática de Faker.js.
6. **Chaos / Flaky Mode:**
   - Taxa de falha aleatória (`0–100%`) por endpoint retornando `503 Service Unavailable` com `X-Mock-Chaos: true`.
7. **MCP Server Local (`mcp/server.mjs` + `docs/MCP.md`):**
   - Servidor stdio JSON-RPC 2.0 sem dependências externas para conectar direto em **Cursor**, **Claude Code**, **VS Code** e **Antigravity**.
8. **Guia Interativo na Aplicação + Polimento Visual:**
   - Modal completo `GuideModal.tsx` com 5 abas e botões de copiar.
   - Animações sutis com `framer-motion` e dropdowns customizados (`CustomSelect.tsx`) substituindo todos os `<select>` nativos.
   - Renomear/excluir projeto, duplicar endpoint e limpar logs.
