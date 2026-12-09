# Dia 2 — Design Unslop, Faker.js Dinâmico e Regras Condicionais

## Objetivo do Dia 2
Elevar o acabamento visual e a experiência de uso (seguindo a metodologia `heydamir/unslop`) e adicionar os principais recursos de simulação avançada do **Mockfly** e **Postman**: geração de dados dinâmicos com **Faker.js**, arrays dinâmicos (`$repeat`), **regras condicionais** por header/query/param e **Request Inspector** clicável.

---

## 1. Refatoração Visual e UX (`unslop`)
- **Chrome silencioso:** Remoção de pílulas decorativas e cores espalhadas; paleta neutra com divisórias de `1px`, scrollbars discretas (`src/app/globals.css`) e hierarquia de texto em 3 níveis.
- **Syntax Highlight no Testador:** Criado `src/components/JsonHighlight.tsx` para colorir chaves, strings, números, booleanos e `null` nas respostas JSON ao vivo.
- **Atalhos e produtividade:**
  - `⌘S` / `Ctrl+S` para salvar o endpoint.
  - `⌘↵` / `Ctrl+Enter` para disparar o teste imediatamente.
  - Indicador de alterações não salvas (`●`) no botão **Salvar**.
  - Filtro rápido de rotas na sidebar.
  - Métricas de resposta (`status`, `ms`, `B`/`KB`) e inspeção de **Response Headers**.
  - **Request Inspector** na aba **Logs**: clicar em qualquer log expande `Query`, `Body` e `Headers` recebidos.

---

## 2. Motor de Templates Faker.js + Arrays Dinâmicos
Criado `src/lib/mock-engine.ts` integrado ao motor `/api/m/[projectId]/[[...slug]]`:
- **Expressões Faker.js:** qualquer `{{faker.<modulo>.<metodo>}}` é avaliado dinamicamente a cada requisição (ex.: `{{faker.person.fullName}}`, `{{faker.internet.email}}`, `{{faker.commerce.productName}}`, `{{faker.commerce.price}}`, `{{faker.company.name}}`).
- **Arrays dinâmicos (`$repeat`):** qualquer objeto JSON no formato:
  ```json
  {
    "items": {
      "$repeat": 5,
      "$item": {
        "id": "{{uuid}}",
        "index": "{{index}}",
        "name": "{{faker.person.fullName}}"
      }
    }
  }
  ```
  é expandido automaticamente em um array com 5 itens únicos (até 100 itens), mantendo o template 100% JSON válido.
- **Preset rápido na UI:** botão **Preset Lista Faker** na aba Resposta JSON + chips clicáveis que inserem na posição do cursor.

---

## 3. Regras Condicionais
- **Banco de Dados:** adicionada coluna `rules_json` na tabela `endpoints` (`src/db/schema.ts`) com migração automática segura (`ALTER TABLE`) em `src/db/index.ts`.
- **Avaliador (`evaluateRules`):** suporta condições por `header`, `query` ou `param` de rota, com operadores `equals`, `not_equals`, `contains`, `exists` e `missing`. A primeira regra ativa que casar sobrescreve `statusCode` e `responseBody` (e inclui o header `X-Mock-Rule-Id`).
- **Interface:** nova aba **Regras** no editor de endpoint + campo de **Header customizado** no Testador para validar cenários como `401 Unauthorized` sem `Authorization`.

---

## Próximos Passos (Dia 3)
- [ ] Importação rápida (colar JSON / OpenAPI / coleção Postman).
- [ ] Modo stateful opcional (CRUD em memória/SQLite) ou geração por prompt.
- [ ] Preparação para deploy online.
