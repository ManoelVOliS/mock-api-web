"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Download, Play, X, XCircle } from "lucide-react";

export interface RunnerEndpoint {
  id: string;
  method: string;
  path: string;
  statusCode: number;
  enabled: boolean;
}

interface RunResult {
  id: string;
  method: string;
  path: string;
  expectedStatus: number;
  actualStatus: number;
  durationMs: number;
  passed: boolean;
}

interface RunnerModalProps {
  open: boolean;
  onClose: () => void;
  origin: string;
  projectId: string | null;
  projectName: string;
  endpoints: RunnerEndpoint[];
}

export default function RunnerModal({
  open,
  onClose,
  origin,
  projectId,
  projectName,
  endpoints,
}: RunnerModalProps) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RunResult[]>([]);

  const handleRunAll = async () => {
    if (!projectId || running) return;
    setRunning(true);
    setResults([]);

    const activeList = endpoints.filter((e) => e.enabled);
    const acc: RunResult[] = [];

    for (const ep of activeList) {
      const testPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, "123");
      const url = `${origin}/api/m/${projectId}${testPath.startsWith("/") ? testPath : `/${testPath}`}`;
      const started = performance.now();
      let actualStatus = 0;
      try {
        const init: RequestInit = { method: ep.method };
        if (ep.method !== "GET" && ep.method !== "DELETE") {
          init.headers = { "Content-Type": "application/json" };
          init.body = JSON.stringify({ test: true });
        }
        const res = await fetch(url, init);
        actualStatus = res.status;
      } catch {
        actualStatus = 0;
      }
      const durationMs = Math.round(performance.now() - started);
      acc.push({
        id: ep.id,
        method: ep.method,
        path: ep.path,
        expectedStatus: ep.statusCode,
        actualStatus,
        durationMs,
        passed: actualStatus === ep.statusCode,
      });
      setResults([...acc]);
    }

    setRunning(false);
  };

  const handleExportBru = () => {
    if (!projectId) return;
    const chunks = endpoints.map((ep, idx) => {
      const testPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, "123");
      return [
        `# --- ${ep.method} ${ep.path} ---`,
        `meta {`,
        `  name: ${ep.method} ${ep.path}`,
        `  type: http`,
        `  seq: ${idx + 1}`,
        `}`,
        ``,
        `${ep.method.toLowerCase()} {`,
        `  url: {{baseUrl}}${testPath}`,
        `  body: none`,
        `  auth: none`,
        `}`,
        ``,
        `assert {`,
        `  res.status: eq ${ep.statusCode}`,
        `}`,
      ].join("\n");
    });

    const content = `# Bruno Collection (.bru) — ${projectName}\n# baseUrl = ${origin}/api/m/${projectId}\n\n${chunks.join(
      "\n\n"
    )}\n`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.bru`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const passedCount = results.filter((r) => r.passed).length;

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
            className="w-full max-w-2xl max-h-[80vh] rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Collection Runner (estilo Bruno)
                </h2>
                <p className="text-xs text-zinc-500">
                  Execute todas as rotas ativas em sequência ou exporte no formato <code>.bru</code> para Git.
                </p>
              </div>
              <button
                onClick={onClose}
                className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="text-xs text-zinc-400 font-mono">
                {results.length > 0 ? (
                  <span>
                    <span className="text-emerald-400">{passedCount} PASS</span> ·{" "}
                    <span className="text-rose-400">
                      {results.length - passedCount} FAIL
                    </span>{" "}
                    de {results.length}
                  </span>
                ) : (
                  <span>{endpoints.filter((e) => e.enabled).length} rotas ativas</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportBru}
                  className="h-8 px-3 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar .bru
                </button>
                <button
                  onClick={handleRunAll}
                  disabled={running || endpoints.length === 0}
                  className="h-8 px-3.5 inline-flex items-center gap-1.5 rounded bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 disabled:opacity-40 cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" />
                  {running ? "Executando..." : "Rodar Tudo"}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
              {results.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  Clique em <strong>Rodar Tudo</strong> para validar todas as rotas do projeto.
                </div>
              ) : (
                results.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-md border border-zinc-800/80 bg-zinc-900/40 px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {r.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                      )}
                      <span className="text-zinc-400 w-12 shrink-0">{r.method}</span>
                      <span className="text-zinc-200 truncate">{r.path}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums text-[11px]">
                      <span className={r.passed ? "text-emerald-400" : "text-rose-400"}>
                        {r.actualStatus} (esp. {r.expectedStatus})
                      </span>
                      <span className="text-zinc-500">{r.durationMs}ms</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
