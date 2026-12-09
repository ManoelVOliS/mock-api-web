# Guia do MCP Server — MockAPI Studio

O **MockAPI Studio** inclui um **MCP Server local** (zero dependências, Node.js puro em `mcp/server.mjs`) que permite criar, listar e gerar endpoints mockados diretamente de agentes de IA e IDEs como **Cursor**, **Claude Code**, **VS Code** e **Antigravity**.

---

## 1. Pré-requisito
Deixe o MockAPI Studio rodando (localmente ou em produção):
```bash
npm run dev
```
Por padrão, o MCP aponta para `http://localhost:3000`. Se quiser apontar para outra URL (ex.: deploy na Vercel), defina a variável de ambiente `MOCK_API_URL`.

---

## 2. Como configurar na sua IDE / Agente

Use o caminho absoluto do arquivo `mcp/server.mjs` no seu computador.

### Cursor (`~/.cursor/mcp.json` ou `.cursor/mcp.json` no projeto)
```json
{
  "mcpServers": {
    "mock-api-studio": {
      "command": "node",
      "args": ["/home/manoel/Documentos/github/mock-api-web/mcp/server.mjs"],
      "env": {
        "MOCK_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

### Claude Code (CLI)
```bash
claude mcp add mock-api-studio -- node /home/manoel/Documentos/github/mock-api-web/mcp/server.mjs
```

### VS Code (`.vscode/mcp.json`)
```json
{
  "servers": {
    "mock-api-studio": {
      "type": "stdio",
      "command": "node",
      "args": ["/home/manoel/Documentos/github/mock-api-web/mcp/server.mjs"],
      "env": {
        "MOCK_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

### Google Antigravity
Adicione em sua configuração de `mcpServers` com o mesmo bloco:
```json
{
  "mcpServers": {
    "mock-api-studio": {
      "command": "node",
      "args": ["/home/manoel/Documentos/github/mock-api-web/mcp/server.mjs"],
      "env": {
        "MOCK_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

---

## 3. Tools disponíveis

| Tool | Parâmetros | O que faz |
| :--- | :--- | :--- |
| `list_projects` | *(nenhum)* | Lista todos os projetos existentes e seus IDs |
| `list_endpoints` | `projectId` | Lista todos os endpoints de um projeto |
| `create_endpoint` | `projectId`, `method`, `path`, `responseBody`, `statusCode?` | Cria um endpoint mockado e já retorna a `mockUrl` pronta |
| `generate_resource` | `projectId`, `preset?` (`auth` \| `users` \| `tasks` \| `orders`) ou `dsl?` | Gera 5 rotas REST completas com Faker.js |

---

## 4. Exemplos de prompts para usar na IDE
Depois de conectar, basta pedir em linguagem natural:
- *"Liste meus projetos no MockAPI Studio"*
- *"No projeto Demo Store API, crie um endpoint `GET /api/status` retornando `{\"ok\": true}`"*
- *"Gere um CRUD de `invoices: customer, amount, dueDate, paid` no meu projeto do MockAPI Studio"*

---

## 5. Como testar o MCP manualmente no terminal
Você pode validar se o servidor MCP responde ao protocolo JSON-RPC 2.0 executando:
```bash
printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\n' | node mcp/server.mjs
```
Se retornar os dois JSONs com `serverInfo` e a lista das 4 tools, o MCP está 100% operacional.
