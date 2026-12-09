"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Check, Copy, X } from "lucide-react";

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  origin: string;
  projectId: string | null;
}

type GuideTab = "quickstart" | "faker" | "rules" | "crud-proxy" | "bruno" | "mcp";

export default function GuideModal({
  open,
  onClose,
  origin,
  projectId,
}: GuideModalProps) {
  const [tab, setTab] = useState<GuideTab>("quickstart");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const pid = projectId || "SEU_PROJETO_ID";
  const baseUrl = `${origin}/api/m/${pid}`;

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const mcpConfig = JSON.stringify(
    {
      mcpServers: {
        "mock-api-studio": {
          command: "node",
          args: ["/caminho/absoluto/para/mock-api-web/mcp/server.mjs"],
          env: {
            MOCK_API_URL: origin,
          },
        },
      },
    },
    null,
    2
  );

  const repeatExample = JSON.stringify(
    {
      requestId: "{{uuid}}",
      generatedAt: "{{isoDate}}",
      users: {
        $repeat: 5,
        $item: {
          id: "{{uuid}}",
          index: "{{index}}",
          name: "{{faker.person.fullName}}",
          email: "{{faker.internet.email}}",
          company: "{{faker.company.name}}",
        },
      },
    },
    null,
    2
  );

  const tabs: { id: GuideTab; label: string }[] = [
    { id: "quickstart", label: "Início Rápido" },
    { id: "faker", label: "Faker & $repeat" },
    { id: "rules", label: "Regras & Chaos" },
    { id: "crud-proxy", label: "Banco CRUD & Proxy" },
    { id: "bruno", label: "API Real, Runner & GraphQL" },
    { id: "mcp", label: "MCP Server" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl flex flex-col overflow-hidden"
          >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-zinc-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Guia Completo — MockAPI Studio
              </h2>
              <p className="text-xs text-zinc-500">
                Tudo o que você precisa para criar, simular e integrar APIs fake em segundos.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 border-b border-zinc-800 flex gap-4 overflow-x-auto shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? "text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {t.label}
              {tab === t.id && (
                <motion.span
                  layoutId="guide-tab-indicator"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute inset-x-0 bottom-0 h-[1.5px] bg-zinc-100"
                />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-zinc-300 leading-relaxed">
          {tab === "quickstart" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  1. Como funciona a URL dos seus mocks
                </h3>
                <p className="text-zinc-400">
                  Toda rota criada no projeto fica disponível imediatamente com{" "}
                  <strong className="text-zinc-200">CORS liberado</strong> em:
                </p>
                <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 font-mono text-emerald-400 flex items-center justify-between gap-2">
                  <span className="truncate">{baseUrl}/sua-rota</span>
                  <button
                    onClick={() => copy("base", `${baseUrl}/products`)}
                    className="text-zinc-400 hover:text-zinc-100 shrink-0 cursor-pointer"
                  >
                    {copiedKey === "base" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  2. Fluxo recomendado em 3 passos
                </h3>
                <ol className="list-decimal list-inside space-y-1 text-zinc-400">
                  <li>
                    Crie uma rota manual (<strong className="text-zinc-200">+ Novo</strong>),
                    use o <strong className="text-zinc-200">Gerador</strong> (presets/DSL) ou
                    importe um <strong className="text-zinc-200">OpenAPI / Postman</strong>.
                  </li>
                  <li>
                    Edite o método, status HTTP, delay e JSON de resposta e salve com{" "}
                    <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 font-mono text-[10px]">
                      ⌘S
                    </kbd>
                    .
                  </li>
                  <li>
                    Teste ao vivo no painel direito com{" "}
                    <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 font-mono text-[10px]">
                      ⌘↵
                    </kbd>{" "}
                    e inspecione cada chamada na aba <strong className="text-zinc-200">Logs</strong>.
                  </li>
                </ol>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  3. Exportação e Backup
                </h3>
                <p className="text-zinc-400">
                  Use <strong className="text-zinc-200">OpenAPI</strong> na barra superior para
                  baixar uma especificação OpenAPI 3.0 (Swagger) pronta para o backend, ou{" "}
                  <strong className="text-zinc-200">Exportar</strong> para salvar o backup JSON
                  completo do projeto.
                </p>
              </div>
            </>
          )}

          {tab === "faker" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Variáveis dinâmicas e Faker.js
                </h3>
                <p className="text-zinc-400">
                  Qualquer placeholder abaixo é avaliado a cada requisição recebida:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                  {[
                    ["{{uuid}}", "UUID v4 aleatório"],
                    ["{{isoDate}}", "Data/hora atual ISO-8601"],
                    ["{{timestamp}}", "Timestamp em ms"],
                    ["{{param.id}}", "Parâmetro da rota (:id)"],
                    ["{{query.search}}", "Query string (?search=...)"],
                    ["{{header.authorization}}", "Header enviado no request"],
                    ["{{faker.person.fullName}}", "Nome completo aleatório"],
                    ["{{faker.internet.email}}", "E-mail realista"],
                    ["{{faker.commerce.productName}}", "Nome de produto"],
                    ["{{faker.commerce.price}}", "Preço aleatório"],
                  ].map(([token, desc]) => (
                    <div
                      key={token}
                      className="rounded border border-zinc-800/80 bg-zinc-900/40 px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-emerald-300">{token}</span>
                      <span className="text-zinc-500 font-sans text-[11px]">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-zinc-100">
                    Arrays dinâmicos com $repeat
                  </h3>
                  <button
                    onClick={() => copy("repeat", repeatExample)}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  >
                    {copiedKey === "repeat" ? "Copiado!" : "Copiar exemplo"}
                  </button>
                </div>
                <p className="text-zinc-400">
                  Use <code className="text-zinc-200">$repeat</code> (1 a 100) +{" "}
                  <code className="text-zinc-200">$item</code> para gerar listas com dados
                  únicos mantendo seu template 100% JSON válido:
                </p>
                <pre className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                  {repeatExample}
                </pre>
              </div>
            </>
          )}

          {tab === "rules" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Regras Condicionais (aba Regras)
                </h3>
                <p className="text-zinc-400">
                  Permite retornar status HTTP e JSON diferentes dependendo do que chega na
                  requisição — ideal para simular autenticação, erros de validação ou estados
                  específicos:
                </p>
                <ul className="list-disc list-inside space-y-1 text-zinc-400">
                  <li>
                    <strong className="text-zinc-200">Alvos:</strong>{" "}
                    <code>header</code>, <code>query</code> ou <code>param</code>.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Operadores:</strong>{" "}
                    <code>igual a</code>, <code>diferente de</code>, <code>contém</code>,{" "}
                    <code>existe</code> e <code>ausente</code>.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Exemplo:</strong> Se{" "}
                    <code>header Authorization</code> estiver <code>ausente</code> → retornar{" "}
                    <code>401 Unauthorized</code>.
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <h3 className="text-sm font-medium text-zinc-100">
                  Chaos / Flaky Mode (campo Falha %)
                </h3>
                <p className="text-zinc-400">
                  Defina uma porcentagem de <code className="text-zinc-200">0%</code> a{" "}
                  <code className="text-zinc-200">100%</code> no editor do endpoint. O motor
                  falhará aleatoriamente nessa proporção retornando{" "}
                  <code className="text-rose-400">503 Service Unavailable</code> com header{" "}
                  <code className="text-zinc-200">X-Mock-Chaos: true</code> — perfeito para
                  testar retries e estados de erro no frontend.
                </p>
              </div>
            </>
          )}

          {tab === "crud-proxy" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Banco Fake Real (CRUD Stateful)
                </h3>
                <p className="text-zinc-400">
                  Na sidebar esquerda, alterne para <strong className="text-zinc-200">Banco CRUD</strong>{" "}
                  e crie uma coleção (ex.: <code>tasks</code>). Ela já nasce com 3 registros no
                  SQLite e libera automaticamente:
                </p>
                <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-[11px] space-y-1 text-zinc-300">
                  <div>
                    <span className="text-emerald-400">GET</span> {baseUrl}/tasks{" "}
                    <span className="text-zinc-500">(suporta ?search= e ?limit=)</span>
                  </div>
                  <div>
                    <span className="text-emerald-400">GET</span> {baseUrl}/tasks/:id
                  </div>
                  <div>
                    <span className="text-amber-400">POST</span> {baseUrl}/tasks
                  </div>
                  <div>
                    <span className="text-violet-400">PATCH</span> {baseUrl}/tasks/:id
                  </div>
                  <div>
                    <span className="text-rose-400">DELETE</span> {baseUrl}/tasks/:id
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <h3 className="text-sm font-medium text-zinc-100">
                  Proxy Mode (Passthrough)
                </h3>
                <p className="text-zinc-400">
                  Clique em <strong className="text-zinc-200">Proxy</strong> na barra superior e
                  informe uma URL base real (ex.:{" "}
                  <code>https://jsonplaceholder.typicode.com</code>). Toda rota que não estiver
                  mockada nem no Banco CRUD será encaminhada automaticamente para esse destino
                  com CORS liberado e registrada nos Logs.
                </p>
              </div>
            </>
          )}

          {tab === "bruno" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Testador de APIs Reais + Estilo Bruno
                </h3>
                <p className="text-zinc-400">
                  Cole qualquer URL externa (ex.:{" "}
                  <code className="text-zinc-200">https://jsonplaceholder.typicode.com/todos/1</code>)
                  no Testador — o servidor faz o proxy sem CORS. Use{" "}
                  <strong className="text-zinc-200">Env</strong> (salvo no navegador) para
                  variáveis como <code>{"{{token}}"}</code>, escolha o{" "}
                  <strong className="text-zinc-200">Auth Helper</strong> (Bearer / API Key) e
                  defina <strong className="text-zinc-200">Asserts</strong> (status esperado e
                  latência máxima).
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <h3 className="text-sm font-medium text-zinc-100">
                  Collection Runner & Exportação .bru
                </h3>
                <p className="text-zinc-400">
                  Clique em <strong className="text-zinc-200">Runner</strong> no header para
                  disparar todas as rotas ativas em sequência com relatório{" "}
                  <code className="text-emerald-400">PASS</code> /{" "}
                  <code className="text-rose-400">FAIL</code> ou baixar o arquivo{" "}
                  <code>.bru</code> para versionar no Git.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <h3 className="text-sm font-medium text-zinc-100">
                  Webhooks Assíncronos & GraphQL Mock
                </h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-400">
                  <li>
                    <strong className="text-zinc-200">Webhook:</strong> na aba{" "}
                    <code>Webhook</code> do editor, configure URL, delay e payload JSON para
                    disparar callbacks <code>POST</code> após cada chamada.
                  </li>
                  <li>
                    <strong className="text-zinc-200">GraphQL:</strong> envie{" "}
                    <code>POST {baseUrl}/graphql</code> com <code>operationName</code> — o motor
                    roteia automaticamente para <code>POST /graphql/&lt;operationName&gt;</code>.
                  </li>
                </ul>
              </div>
            </>
          )}

          {tab === "mcp" && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Conecte no Cursor, Claude Code, VS Code ou Antigravity
                </h3>
                <p className="text-zinc-400">
                  O projeto já inclui um servidor MCP em{" "}
                  <code className="text-zinc-200">mcp/server.mjs</code> (Node.js puro, zero
                  dependências). Adicione o bloco abaixo na configuração MCP da sua IDE:
                </p>
                <div className="relative">
                  <button
                    onClick={() => copy("mcp", mcpConfig)}
                    className="absolute right-2.5 top-2.5 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                  >
                    {copiedKey === "mcp" ? "Copiado!" : "Copiar JSON"}
                  </button>
                  <pre className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                    {mcpConfig}
                  </pre>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-medium text-zinc-100">
                  Tools expostas pelo MCP
                </h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 font-mono text-[11px]">
                  <li>
                    <span className="text-zinc-200">list_projects</span> — lista projetos e IDs
                  </li>
                  <li>
                    <span className="text-zinc-200">list_endpoints</span> — lista rotas de um projeto
                  </li>
                  <li>
                    <span className="text-zinc-200">create_endpoint</span> — cria rota JSON e retorna a URL pronta
                  </li>
                  <li>
                    <span className="text-zinc-200">generate_resource</span> — gera 5 rotas REST via preset ou DSL
                  </li>
                </ul>
              </div>

              <div className="space-y-1">
                <h3 className="text-sm font-medium text-zinc-100">
                  Teste rápido no terminal
                </h3>
                <pre className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5 font-mono text-[11px] text-zinc-400 overflow-x-auto">
                  {`printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\\n{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\\n' | node mcp/server.mjs`}
                </pre>
              </div>
            </>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
