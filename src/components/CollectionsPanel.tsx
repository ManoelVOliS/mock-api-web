"use client";

import { useState } from "react";
import { Check, Copy, Database, Plus, RefreshCw, Trash2 } from "lucide-react";
import JsonHighlight from "./JsonHighlight";

export interface CollectionRecordItem {
  id: string;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface CollectionItem {
  id: string;
  projectId: string;
  name: string;
  createdAt: string;
  records: CollectionRecordItem[];
}

interface CollectionsPanelProps {
  projectId: string;
  origin: string;
  collection: CollectionItem | null;
  onRefresh: () => void;
}

export default function CollectionsPanel({
  projectId,
  origin,
  collection,
  onRefresh,
}: CollectionsPanelProps) {
  const [newRecordJson, setNewRecordJson] = useState(
    '{\n  "name": "Novo registro",\n  "status": "active"\n}'
  );
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!collection) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <Database className="h-6 w-6 text-zinc-600 mb-2" />
        <p className="text-sm font-medium text-zinc-300">
          Nenhuma coleção selecionada
        </p>
        <p className="text-xs text-zinc-500 mt-1 max-w-xs">
          Crie uma coleção na sidebar (ex.: <code>tasks</code> ou <code>users</code>) para ter uma API REST completa com persistência real em SQLite.
        </p>
      </div>
    );
  }

  const baseUrl = `${origin}/api/m/${projectId}/${collection.name}`;

  const copyBaseUrl = () => {
    navigator.clipboard.writeText(baseUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handlePostRecord = async () => {
    setSubmitting(true);
    try {
      await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: newRecordJson,
      });
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    await fetch(`${baseUrl}/${recordId}`, { method: "DELETE" });
    onRefresh();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-4 gap-4">
      {/* Header + Base URL */}
      <div className="space-y-2.5 border-b border-zinc-800/80 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 font-mono">
              /{collection.name}
            </h2>
            <p className="text-xs text-zinc-500">
              CRUD Stateful automático — GET, POST, PUT, PATCH e DELETE persistem no SQLite.
            </p>
          </div>
          <button
            onClick={onRefresh}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Atualizar
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-800/70 bg-zinc-900/40 px-3 py-1.5">
          <span className="text-[11px] font-mono text-zinc-300 truncate">
            {baseUrl}
          </span>
          <button
            onClick={copyBaseUrl}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copiar URL
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] font-mono text-zinc-400">
          <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5">
            <span className="text-emerald-400">GET</span> /{collection.name}
          </span>
          <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5">
            <span className="text-amber-400">POST</span> /{collection.name}
          </span>
          <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5">
            <span className="text-violet-400">PATCH</span> /{collection.name}/:id
          </span>
          <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5">
            <span className="text-rose-400">DELETE</span> /{collection.name}/:id
          </span>
        </div>
      </div>

      {/* Quick POST Creator */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-300">
            Inserir registro via POST
          </span>
          <button
            onClick={handlePostRecord}
            disabled={submitting}
            className="h-7 px-3 inline-flex items-center gap-1 rounded bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Criando..." : "POST registro"}
          </button>
        </div>
        <textarea
          rows={3}
          value={newRecordJson}
          onChange={(e) => setNewRecordJson(e.target.value)}
          spellCheck={false}
          className="w-full rounded-md border border-zinc-800/80 bg-zinc-950 p-2.5 text-xs font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none resize-none"
        />
      </div>

      {/* Live Records List */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-400">
          Registros salvos ({collection.records.length})
        </div>

        {collection.records.length === 0 ? (
          <div className="rounded-md border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
            Coleção vazia. Faça um POST acima ou via curl/fetch.
          </div>
        ) : (
          <div className="space-y-2">
            {collection.records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-md border border-zinc-800/80 bg-[#0c0c0f] p-3 relative group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-mono text-zinc-500">
                    id: <span className="text-zinc-300">{rec.id}</span>
                  </span>
                  <button
                    onClick={() => handleDeleteRecord(rec.id)}
                    title="Excluir registro (DELETE)"
                    className="text-zinc-500 hover:text-rose-400 p-0.5 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <JsonHighlight code={JSON.stringify(rec.data, null, 2)} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
