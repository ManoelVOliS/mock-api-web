#!/usr/bin/env node
/**
 * MockAPI Studio — Zero-dependency Local MCP Server (stdio JSON-RPC 2.0)
 *
 * Usage in Cursor / Claude Code / VS Code / Antigravity MCP config:
 *   {
 *     "mcpServers": {
 *       "mock-api-studio": {
 *         "command": "node",
 *         "args": ["/absolute/path/to/mock-api-web/mcp/server.mjs"],
 *         "env": { "MOCK_API_URL": "http://localhost:3000" }
 *       }
 *     }
 *   }
 */

import readline from "node:readline";

const BASE_URL = (process.env.MOCK_API_URL || "http://localhost:3000").replace(
  /\/+$/,
  ""
);

const TOOLS = [
  {
    name: "list_projects",
    description: "Lista todos os projetos do MockAPI Studio",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_endpoints",
    description: "Lista todos os endpoints mockados de um projeto",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "ID do projeto" },
      },
      required: ["projectId"],
    },
  },
  {
    name: "create_endpoint",
    description: "Cria um novo endpoint JSON mockado em um projeto",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "ID do projeto" },
        method: {
          type: "string",
          enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
          description: "Método HTTP",
        },
        path: { type: "string", description: "Rota (ex: /users/:id)" },
        statusCode: { type: "number", description: "Status HTTP (padrão 200)" },
        responseBody: { type: "string", description: "Body JSON de resposta" },
      },
      required: ["projectId", "method", "path", "responseBody"],
    },
  },
  {
    name: "generate_resource",
    description:
      "Gera 5 rotas REST completas com Faker.js a partir de um preset (auth, users, tasks, orders) ou DSL (ex: customers: name, email, city)",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "ID do projeto" },
        preset: { type: "string", description: "Preset: auth | users | tasks | orders" },
        dsl: { type: "string", description: "DSL no formato recurso: campo1, campo2" },
      },
      required: ["projectId"],
    },
  },
];

async function callTool(name, args = {}) {
  if (name === "list_projects") {
    const res = await fetch(`${BASE_URL}/api/projects`);
    return await res.json();
  }
  if (name === "list_endpoints") {
    const res = await fetch(`${BASE_URL}/api/projects/${args.projectId}/endpoints`);
    return await res.json();
  }
  if (name === "create_endpoint") {
    const res = await fetch(`${BASE_URL}/api/projects/${args.projectId}/endpoints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: args.method,
        path: args.path,
        statusCode: args.statusCode || 200,
        responseBody: args.responseBody,
      }),
    });
    const data = await res.json();
    return {
      ...data,
      mockUrl: `${BASE_URL}/api/m/${args.projectId}${args.path.startsWith("/") ? args.path : `/${args.path}`}`,
    };
  }
  if (name === "generate_resource") {
    const res = await fetch(`${BASE_URL}/api/projects/${args.projectId}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset: args.preset, dsl: args.dsl }),
    });
    return await res.json();
  }
  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;

  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "mock-api-studio", version: "1.0.0" },
      },
    });
  }

  if (method === "notifications/initialized") {
    return;
  }

  if (method === "tools/list") {
    return send({
      jsonrpc: "2.0",
      id,
      result: { tools: TOOLS },
    });
  }

  if (method === "tools/call") {
    try {
      const output = await callTool(params?.name, params?.arguments);
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        },
      });
    } catch (err) {
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [
            {
              type: "text",
              text: err instanceof Error ? err.message : String(err),
            },
          ],
        },
      });
    }
  }

  if (id !== undefined) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
});
