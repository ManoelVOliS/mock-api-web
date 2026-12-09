"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  CopyPlus,
  Download,
  FileCode2,
  FolderPlus,
  Globe,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import JsonHighlight from "./JsonHighlight";
import CollectionsPanel, { CollectionItem } from "./CollectionsPanel";
import CustomSelect from "./CustomSelect";
import GuideModal from "./GuideModal";
import RunnerModal from "./RunnerModal";
import { generateTsAndZod } from "@/lib/code-gen";

interface ProjectItem {
  id: string;
  name: string;
  description: string;
  proxyTargetUrl?: string;
  networkProfile?: string;
  createdAt: string;
  endpointCount?: number;
}

interface EndpointItem {
  id: string;
  projectId: string;
  method: string;
  path: string;
  statusCode: number;
  delayMs: number;
  errorRate?: number;
  headersJson: string;
  responseBody: string;
  rulesJson?: string;
  requiredFields?: string;
  webhookUrl?: string;
  webhookDelayMs?: number;
  webhookBody?: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MockRuleItem {
  id: string;
  enabled: boolean;
  target: "header" | "query" | "param";
  key: string;
  operator: "equals" | "not_equals" | "contains" | "exists" | "missing";
  value: string;
  statusCode: number;
  responseBody: string;
}

interface RequestLogItem {
  id: string;
  projectId: string;
  endpointId: string | null;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  requestHeadersJson?: string;
  requestBody?: string | null;
  queryJson?: string;
  createdAt: string;
}

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

const METHOD_COLORS: Record<string, string> = {
  GET: "text-emerald-400",
  POST: "text-amber-400",
  PUT: "text-sky-400",
  PATCH: "text-violet-400",
  DELETE: "text-rose-400",
  WEBHOOK: "text-cyan-400",
};

const METHOD_DOTS: Record<string, string> = {
  GET: "bg-emerald-400",
  POST: "bg-amber-400",
  PUT: "bg-sky-400",
  PATCH: "bg-violet-400",
  DELETE: "bg-rose-400",
};

const STATUS_PRESETS = [
  { code: 200, label: "200 OK" },
  { code: 201, label: "201 Created" },
  { code: 204, label: "204 No Content" },
  { code: 400, label: "400 Bad Request" },
  { code: 401, label: "401 Unauthorized" },
  { code: 403, label: "403 Forbidden" },
  { code: 404, label: "404 Not Found" },
  { code: 422, label: "422 Unprocessable" },
  { code: 500, label: "500 Server Error" },
];

const TEMPLATE_CHIPS = [
  "{{uuid}}",
  "{{isoDate}}",
  "{{param.id}}",
  "{{faker.person.fullName}}",
  "{{faker.internet.email}}",
  "{{faker.commerce.productName}}",
  "{{faker.commerce.price}}",
];

const FAKER_LIST_PRESET = JSON.stringify(
  {
    requestId: "{{uuid}}",
    items: {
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

function statusColor(code: number) {
  if (code >= 200 && code < 300) return "text-emerald-400";
  if (code >= 300 && code < 400) return "text-sky-400";
  if (code >= 400 && code < 500) return "text-amber-400";
  return "text-rose-400";
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function MockStudio() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [endpoints, setEndpoints] = useState<EndpointItem[]>([]);
  const [logs, setLogs] = useState<RequestLogItem[]>([]);
  const [activeEndpointId, setActiveEndpointId] = useState<string | null>(null);
  const [sidebarMode, setSidebarMode] = useState<"endpoints" | "collections">("endpoints");
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // New / Rename project form
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [renamingProject, setRenamingProject] = useState(false);
  const [renameProjectName, setRenameProjectName] = useState("");

  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Proxy modal
  const [proxyOpen, setProxyOpen] = useState(false);
  const [proxyUrlInput, setProxyUrlInput] = useState("");
  const [savingProxy, setSavingProxy] = useState(false);

  // Resource Generator modal
  const [genOpen, setGenOpen] = useState(false);
  const [genDsl, setGenDsl] = useState("customers: name, email, company, city, active");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Guide & Runner modals
  const [guideOpen, setGuideOpen] = useState(false);
  const [runnerOpen, setRunnerOpen] = useState(false);

  // Environments (localStorage, Bruno-style {{var}})
  const [envOpen, setEnvOpen] = useState(false);
  const [envVarsText, setEnvVarsText] = useState(
    '{\n  "token": "demo-token-123",\n  "externalApi": "https://jsonplaceholder.typicode.com"\n}'
  );

  // Tester Auth Helper & Asserts
  const [authType, setAuthType] = useState<"none" | "bearer" | "apikey">("none");
  const [authToken, setAuthToken] = useState("{{token}}");
  const [assertExpectedStatus, setAssertExpectedStatus] = useState("");
  const [assertMaxMs, setAssertMaxMs] = useState("");

  // Editor state
  const [method, setMethod] = useState("GET");
  const [path, setPath] = useState("/items");
  const [statusCode, setStatusCode] = useState(200);
  const [delayMs, setDelayMs] = useState(0);
  const [errorRate, setErrorRate] = useState(0);
  const [headersJson, setHeadersJson] = useState(
    '{\n  "Content-Type": "application/json"\n}'
  );
  const [responseBody, setResponseBody] = useState('{\n  "ok": true\n}');
  const [rules, setRules] = useState<MockRuleItem[]>([]);
  const [requiredFields, setRequiredFields] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookDelayMs, setWebhookDelayMs] = useState(1500);
  const [webhookBody, setWebhookBody] = useState(
    '{\n  "event": "completed",\n  "id": "{{uuid}}",\n  "timestamp": "{{isoDate}}"\n}'
  );
  const [enabled, setEnabled] = useState(true);
  const [editorTab, setEditorTab] = useState<
    "body" | "rules" | "webhook" | "headers" | "snippets"
  >("body");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Tester & Logs state
  const [rightTab, setRightTab] = useState<"tester" | "logs">("tester");
  const [responseSubTab, setResponseSubTab] = useState<"body" | "headers">("body");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [testPathOverride, setTestPathOverride] = useState("");
  const [testHeaderKey, setTestHeaderKey] = useState("");
  const [testHeaderVal, setTestHeaderVal] = useState("");
  const [testReqBody, setTestReqBody] = useState('{\n  "name": "Novo item"\n}');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: number;
    durationMs: number;
    bytes: number;
    body: string;
    isJson: boolean;
    headers: Record<string, string>;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [origin, setOrigin] = useState("http://localhost:3000");

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const loadedEndpointIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const savedEnv = window.localStorage.getItem("mockapi_env_vars");
      if (savedEnv) setEnvVarsText(savedEnv);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mockapi_env_vars", envVarsText);
    }
  }, [envVarsText]);

  const loadProjects = useCallback(async () => {
    const res = await fetch("/api/projects");
    const data = await res.json();
    const list: ProjectItem[] = data.projects || [];
    setProjects(list);
    if (list.length > 0) {
      setActiveProjectId((prev) => prev || list[0].id);
    }
    setLoading(false);
  }, []);

  const loadProjectDetails = useCallback(async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}`);
    if (!res.ok) return;
    const data = await res.json();
    const eps: EndpointItem[] = data.endpoints || [];
    setEndpoints(eps);
    setLogs(data.logs || []);
    setActiveEndpointId((prev) => {
      if (prev && eps.some((e) => e.id === prev)) return prev;
      return eps[0]?.id || null;
    });

    const colRes = await fetch(`/api/projects/${projectId}/collections`);
    if (colRes.ok) {
      const colData = await colRes.json();
      const cols: CollectionItem[] = colData.collections || [];
      setCollections(cols);
      setActiveCollectionId((prev) => {
        if (prev && cols.some((c) => c.id === prev)) return prev;
        return cols[0]?.id || null;
      });
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (activeProjectId) {
      loadProjectDetails(activeProjectId);
    }
  }, [activeProjectId, loadProjectDetails]);

  const activeEndpoint = useMemo(
    () => endpoints.find((e) => e.id === activeEndpointId) || null,
    [endpoints, activeEndpointId]
  );

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) || null,
    [collections, activeCollectionId]
  );

  const filteredEndpoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return endpoints;
    return endpoints.filter(
      (ep) =>
        ep.path.toLowerCase().includes(q) || ep.method.toLowerCase().includes(q)
    );
  }, [endpoints, searchQuery]);

  useEffect(() => {
    if (!activeEndpoint) {
      loadedEndpointIdRef.current = null;
      return;
    }
    if (loadedEndpointIdRef.current === activeEndpoint.id) return;
    loadedEndpointIdRef.current = activeEndpoint.id;

    setMethod(activeEndpoint.method);
    setPath(activeEndpoint.path);
    setStatusCode(activeEndpoint.statusCode);
    setDelayMs(activeEndpoint.delayMs);
    setErrorRate(activeEndpoint.errorRate || 0);
    setHeadersJson(activeEndpoint.headersJson);
    setResponseBody(activeEndpoint.responseBody);
    try {
      const parsed = JSON.parse(activeEndpoint.rulesJson || "[]");
      setRules(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRules([]);
    }
    setRequiredFields(activeEndpoint.requiredFields || "");
    setWebhookUrl(activeEndpoint.webhookUrl || "");
    setWebhookDelayMs(activeEndpoint.webhookDelayMs ?? 1500);
    setWebhookBody(
      activeEndpoint.webhookBody ||
        '{\n  "event": "completed",\n  "id": "{{uuid}}",\n  "timestamp": "{{isoDate}}"\n}'
    );
    setEnabled(activeEndpoint.enabled);
    setTestPathOverride(activeEndpoint.path.replace(/:([a-zA-Z0-9_]+)/g, "123"));
    setTestResult(null);
  }, [activeEndpoint]);

  const isDirty = useMemo(() => {
    if (!activeEndpoint) return false;
    return (
      method !== activeEndpoint.method ||
      path !== activeEndpoint.path ||
      statusCode !== activeEndpoint.statusCode ||
      delayMs !== activeEndpoint.delayMs ||
      errorRate !== (activeEndpoint.errorRate || 0) ||
      headersJson !== activeEndpoint.headersJson ||
      responseBody !== activeEndpoint.responseBody ||
      JSON.stringify(rules) !== (activeEndpoint.rulesJson || "[]") ||
      requiredFields !== (activeEndpoint.requiredFields || "") ||
      webhookUrl !== (activeEndpoint.webhookUrl || "") ||
      webhookDelayMs !== (activeEndpoint.webhookDelayMs ?? 1500) ||
      webhookBody !== (activeEndpoint.webhookBody || "") ||
      enabled !== activeEndpoint.enabled
    );
  }, [
    activeEndpoint,
    method,
    path,
    statusCode,
    delayMs,
    errorRate,
    headersJson,
    responseBody,
    rules,
    requiredFields,
    webhookUrl,
    webhookDelayMs,
    webhookBody,
    enabled,
  ]);

  const jsonValidation = useMemo(() => {
    try {
      JSON.parse(responseBody);
      return { valid: true };
    } catch {
      return { valid: false };
    }
  }, [responseBody]);

  const fullMockUrl = useMemo(() => {
    if (!activeProjectId) return "";
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `${origin}/api/m/${activeProjectId}${cleanPath}`;
  }, [origin, activeProjectId, path]);

  const envMap = useMemo<Record<string, string>>(() => {
    try {
      const parsed = JSON.parse(envVarsText);
      if (parsed && typeof parsed === "object") {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          out[k] = String(v);
        }
        return out;
      }
    } catch {
      // ignore invalid JSON
    }
    return {};
  }, [envVarsText]);

  const interpolateEnv = useCallback(
    (input: string) =>
      input.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (full, key: string) =>
        key in envMap ? envMap[key] : full
      ),
    [envMap]
  );

  const testUrl = useMemo(() => {
    const raw = interpolateEnv((testPathOverride || path).trim());
    if (/^https?:\/\//i.test(raw)) return raw;
    if (!activeProjectId) return "";
    const cleanPath = raw.startsWith("/") ? raw : `/${raw}`;
    return `${origin}/api/m/${activeProjectId}${cleanPath}`;
  }, [origin, activeProjectId, testPathOverride, path, interpolateEnv]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const insertTemplateChip = (chip: string) => {
    const el = bodyTextareaRef.current;
    if (!el) {
      copyText(chip, chip);
      return;
    }
    const start = el.selectionStart ?? responseBody.length;
    const end = el.selectionEnd ?? responseBody.length;
    const next = responseBody.slice(0, start) + chip + responseBody.slice(end);
    setResponseBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + chip.length, start + chip.length);
    });
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newProjectName.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setProjects((prev) => [data.project, ...prev]);
      setActiveProjectId(data.project.id);
      setNewProjectName("");
      setCreatingProject(false);
    }
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const handleChangeNetworkProfile = async (profile: string) => {
    if (!activeProjectId) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProjectId ? { ...p, networkProfile: profile } : p
      )
    );
    await fetch(`/api/projects/${activeProjectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ networkProfile: profile }),
    });
  };

  const handleSaveProxy = async () => {
    if (!activeProjectId || savingProxy) return;
    setSavingProxy(true);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proxyTargetUrl: proxyUrlInput.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setProjects((prev) =>
          prev.map((p) =>
            p.id === activeProjectId
              ? { ...p, proxyTargetUrl: data.project.proxyTargetUrl }
              : p
          )
        );
        setProxyOpen(false);
      }
    } finally {
      setSavingProxy(false);
    }
  };

  const handleGenerate = async (payload: { preset?: string; dsl?: string }) => {
    if (!activeProjectId || generating) return;
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || "Erro ao gerar rotas");
        return;
      }
      setEndpoints((prev) => [...data.endpoints, ...prev]);
      if (data.endpoints?.[0]?.id) {
        setActiveEndpointId(data.endpoints[0].id);
        setSidebarMode("endpoints");
      }
      setGenOpen(false);
    } catch {
      setGenError("Erro de rede ao gerar rotas.");
    } finally {
      setGenerating(false);
    }
  };

  const handleExportProject = () => {
    const project = projects.find((p) => p.id === activeProjectId);
    if (!project) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
      },
      endpoints: endpoints.map((ep) => ({
        method: ep.method,
        path: ep.path,
        statusCode: ep.statusCode,
        delayMs: ep.delayMs,
        headersJson: ep.headersJson,
        responseBody: ep.responseBody,
        rulesJson: ep.rulesJson || "[]",
        enabled: ep.enabled,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.mockapi.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = async () => {
    if (!activeProjectId || !importText.trim() || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: importText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Erro ao importar");
        return;
      }
      setEndpoints((prev) => [...data.endpoints, ...prev]);
      if (data.endpoints?.[0]?.id) {
        setActiveEndpointId(data.endpoints[0].id);
      }
      setImportText("");
      setImportOpen(false);
    } catch {
      setImportError("Falha de rede ao importar.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProjectId || !newCollectionName.trim()) return;
    const res = await fetch(`/api/projects/${activeProjectId}/collections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCollectionName.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setCollections((prev) => [data.collection, ...prev]);
      setActiveCollectionId(data.collection.id);
      setNewCollectionName("");
    }
  };

  const handleDeleteCollection = async (id: string) => {
    const res = await fetch(`/api/collections/${id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = collections.filter((c) => c.id !== id);
      setCollections(remaining);
      if (activeCollectionId === id) {
        setActiveCollectionId(remaining[0]?.id || null);
      }
    }
  };

  const handleRenameProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProjectId || !renameProjectName.trim()) return;
    const res = await fetch(`/api/projects/${activeProjectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameProjectName.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProjectId ? { ...p, name: data.project.name } : p
        )
      );
      setRenamingProject(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!activeProjectId || projects.length <= 1) return;
    const res = await fetch(`/api/projects/${activeProjectId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const remaining = projects.filter((p) => p.id !== activeProjectId);
      setProjects(remaining);
      setActiveProjectId(remaining[0]?.id || null);
    }
  };

  const handleDuplicateEndpoint = async (ep: EndpointItem) => {
    if (!activeProjectId) return;
    const res = await fetch(`/api/projects/${activeProjectId}/endpoints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: ep.method,
        path: `${ep.path}-copy`,
        statusCode: ep.statusCode,
        delayMs: ep.delayMs,
        headersJson: ep.headersJson,
        responseBody: ep.responseBody,
        rulesJson: ep.rulesJson || "[]",
        enabled: ep.enabled,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setEndpoints((prev) => [data.endpoint, ...prev]);
      setActiveEndpointId(data.endpoint.id);
    }
  };

  const handleClearLogs = async () => {
    if (!activeProjectId || logs.length === 0) return;
    const res = await fetch(`/api/projects/${activeProjectId}/logs`, {
      method: "DELETE",
    });
    if (res.ok) {
      setLogs([]);
      setExpandedLogId(null);
    }
  };

  const handleCreateEndpoint = async () => {
    if (!activeProjectId) return;
    const res = await fetch(`/api/projects/${activeProjectId}/endpoints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: "GET",
        path: `/resource-${endpoints.length + 1}`,
        statusCode: 200,
        delayMs: 0,
        responseBody: JSON.stringify(
          {
            id: "{{uuid}}",
            message: "Endpoint pronto para uso",
            timestamp: "{{isoDate}}",
          },
          null,
          2
        ),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setEndpoints((prev) => [data.endpoint, ...prev]);
      setActiveEndpointId(data.endpoint.id);
    }
  };

  const handleSaveEndpoint = useCallback(async () => {
    if (!activeEndpointId || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/endpoints/${activeEndpointId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          path,
          statusCode,
          delayMs,
          errorRate,
          headersJson,
          responseBody,
          rulesJson: JSON.stringify(rules),
          requiredFields,
          webhookUrl,
          webhookDelayMs,
          webhookBody,
          enabled,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEndpoints((prev) =>
          prev.map((ep) => (ep.id === activeEndpointId ? data.endpoint : ep))
        );
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 1600);
      }
    } finally {
      setSaving(false);
    }
  }, [
    activeEndpointId,
    saving,
    method,
    path,
    statusCode,
    delayMs,
    errorRate,
    headersJson,
    responseBody,
    rules,
    requiredFields,
    webhookUrl,
    webhookDelayMs,
    webhookBody,
    enabled,
  ]);

  const handleDeleteEndpoint = async (id: string) => {
    const res = await fetch(`/api/endpoints/${id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = endpoints.filter((e) => e.id !== id);
      setEndpoints(remaining);
      if (activeEndpointId === id) {
        setActiveEndpointId(remaining[0]?.id || null);
      }
    }
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(responseBody);
      setResponseBody(JSON.stringify(parsed, null, 2));
    } catch {
      // Keep as-is
    }
  };

  const handleTestEndpoint = useCallback(async () => {
    if (!testUrl || testing) return;
    setTesting(true);
    setRightTab("tester");
    const started = performance.now();
    try {
      const headers: Record<string, string> = {};
      if (authType === "bearer" && authToken.trim()) {
        headers["Authorization"] = `Bearer ${interpolateEnv(authToken.trim())}`;
      } else if (authType === "apikey" && authToken.trim()) {
        headers["X-API-Key"] = interpolateEnv(authToken.trim());
      }
      if (testHeaderKey.trim()) {
        headers[testHeaderKey.trim()] = interpolateEnv(testHeaderVal);
      }

      const isExternal =
        /^https?:\/\//i.test(testUrl) && !testUrl.startsWith(origin);

      if (isExternal) {
        if (method !== "GET" && method !== "DELETE") {
          headers["Content-Type"] = "application/json";
        }
        const proxyRes = await fetch("/api/client-proxy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: testUrl,
            method,
            headers,
            body:
              method !== "GET" && method !== "DELETE"
                ? interpolateEnv(testReqBody)
                : undefined,
          }),
        });
        const data = await proxyRes.json();
        const raw = typeof data.body === "string" ? data.body : JSON.stringify(data);
        let formatted = raw;
        let isJson = false;
        try {
          formatted = JSON.stringify(JSON.parse(raw), null, 2);
          isJson = true;
        } catch {
          // plain text
        }
        setTestResult({
          status: data.status ?? proxyRes.status,
          durationMs: data.durationMs ?? Math.round(performance.now() - started),
          bytes: data.bytes ?? new TextEncoder().encode(raw).length,
          body: formatted,
          isJson,
          headers: data.headers || {},
        });
      } else {
        const init: RequestInit = { method, headers };
        if (method !== "GET" && method !== "DELETE") {
          headers["Content-Type"] = "application/json";
          init.body = interpolateEnv(testReqBody);
        }
        const res = await fetch(testUrl, init);
        const durationMs = Math.round(performance.now() - started);
        const raw = await res.text();
        const bytes = new TextEncoder().encode(raw).length;

        const resHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          resHeaders[k] = v;
        });

        let formatted = raw;
        let isJson = false;
        try {
          formatted = JSON.stringify(JSON.parse(raw), null, 2);
          isJson = true;
        } catch {
          // plain text
        }
        setTestResult({
          status: res.status,
          durationMs,
          bytes,
          body: formatted,
          isJson,
          headers: resHeaders,
        });
        if (activeProjectId) {
          loadProjectDetails(activeProjectId);
        }
      }
    } catch (err) {
      setTestResult({
        status: 0,
        durationMs: Math.round(performance.now() - started),
        bytes: 0,
        body: err instanceof Error ? err.message : "Erro na requisição",
        isJson: false,
        headers: {},
      });
    } finally {
      setTesting(false);
    }
  }, [
    testUrl,
    testing,
    method,
    testReqBody,
    testHeaderKey,
    testHeaderVal,
    authType,
    authToken,
    origin,
    interpolateEnv,
    activeProjectId,
    loadProjectDetails,
  ]);

  // Global keyboard shortcuts: Cmd/Ctrl+S to save, Cmd/Ctrl+Enter to test
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveEndpoint();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleTestEndpoint();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveEndpoint, handleTestEndpoint]);

  const tsAndZod = useMemo(
    () => generateTsAndZod(path, responseBody),
    [path, responseBody]
  );

  const curlSnippet = `curl -X ${method} "${testUrl || fullMockUrl}" \\\n  -H "Content-Type: application/json"${
    method !== "GET" && method !== "DELETE"
      ? ` \\\n  -d '${testReqBody.replace(/\n/g, " ")}'`
      : ""
  }`;

  const fetchSnippet = `const res = await fetch("${testUrl || fullMockUrl}", {\n  method: "${method}",\n  headers: { "Content-Type": "application/json" }${
    method !== "GET" && method !== "DELETE"
      ? `,\n  body: JSON.stringify(${testReqBody})`
      : ""
  }\n});\nconst data = await res.json();`;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#09090b] text-zinc-100 lg:overflow-hidden">
      {/* Quiet Top Chrome */}
      <header className="relative z-30 h-12 shrink-0 border-b border-zinc-800/80 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[13px] font-semibold tracking-tight text-zinc-100">
            MockAPI
          </span>
          <span className="text-zinc-700">/</span>

          {creatingProject ? (
            <form onSubmit={handleCreateProject} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Nome do projeto"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Escape") setCreatingProject(false);
                }}
                className="h-7 w-44 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                className="h-7 rounded bg-zinc-100 px-2.5 text-xs font-medium text-zinc-950 hover:bg-white cursor-pointer"
              >
                Criar
              </button>
              <button
                type="button"
                onClick={() => setCreatingProject(false)}
                className="h-7 px-1.5 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
            </form>
          ) : renamingProject ? (
            <form onSubmit={handleRenameProject} className="flex items-center gap-1.5">
              <input
                type="text"
                value={renameProjectName}
                onChange={(e) => setRenameProjectName(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Escape") setRenamingProject(false);
                }}
                className="h-7 w-44 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                className="h-7 rounded bg-zinc-100 px-2.5 text-xs font-medium text-zinc-950 hover:bg-white cursor-pointer"
              >
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setRenamingProject(false)}
                className="h-7 px-1.5 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1">
              <CustomSelect
                size="sm"
                value={activeProjectId || ""}
                onChange={(val) => setActiveProjectId(val)}
                options={projects.map((p) => ({
                  value: p.id,
                  label: p.name,
                  sublabel: p.endpointCount !== undefined ? `${p.endpointCount} rotas` : undefined,
                }))}
                triggerClassName="border-transparent bg-transparent hover:bg-zinc-900 font-medium text-[13px]"
                menuClassName="min-w-[220px]"
              />
              <button
                onClick={() => setCreatingProject(true)}
                title="Novo projeto"
                className="h-7 w-7 inline-flex items-center justify-center rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
              {activeProject && (
                <button
                  onClick={() => {
                    setRenameProjectName(activeProject.name);
                    setRenamingProject(true);
                  }}
                  title="Renomear projeto"
                  className="h-7 w-7 inline-flex items-center justify-center rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
              {projects.length > 1 && (
                <button
                  onClick={handleDeleteProject}
                  title="Excluir projeto"
                  className="h-7 w-7 inline-flex items-center justify-center rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right header actions + keyboard shortcut hints */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-4 text-[11px] text-zinc-500 mr-2">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                ⌘S
              </kbd>
              Salvar
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                ⌘↵
              </kbd>
              Testar
            </span>
          </div>

          {activeProject && (
            <CustomSelect
              size="sm"
              value={activeProject.networkProfile || "normal"}
              onChange={handleChangeNetworkProfile}
              options={[
                { value: "normal", label: "Normal", dotClassName: "bg-emerald-400" },
                { value: "slow", label: "3G Lento", sublabel: "+1.5s", dotClassName: "bg-amber-400" },
                { value: "chaos", label: "Caos", sublabel: "30% erro", dotClassName: "bg-rose-400" },
                { value: "offline", label: "Offline", sublabel: "503", dotClassName: "bg-zinc-500" },
              ]}
              className="w-[106px]"
              menuClassName="min-w-[175px]"
            />
          )}

          <button
            onClick={() => setRunnerOpen(true)}
            disabled={!activeProjectId || endpoints.length === 0}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 disabled:opacity-40 cursor-pointer"
            title="Executar todas as rotas ou exportar .bru"
          >
            <Play className="h-3 w-3" />
            Runner
          </button>

          <button
            onClick={() => setEnvOpen(true)}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
            title="Variáveis de ambiente ({{token}}, {{externalApi}})"
          >
            Env
          </button>

          <button
            onClick={() => setGuideOpen(true)}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Guia
          </button>

          <button
            onClick={() => {
              setProxyUrlInput(activeProject?.proxyTargetUrl || "");
              setProxyOpen(true);
            }}
            disabled={!activeProjectId}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 disabled:opacity-40 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            Proxy
            {activeProject?.proxyTargetUrl && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            )}
          </button>

          <button
            onClick={() => {
              setGenError(null);
              setGenOpen(true);
            }}
            disabled={!activeProjectId}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 disabled:opacity-40 cursor-pointer"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Gerar
          </button>

          <button
            onClick={() => {
              setImportError(null);
              setImportOpen(true);
            }}
            disabled={!activeProjectId}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 disabled:opacity-40 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar
          </button>

          <a
            href={activeProjectId ? `/api/projects/${activeProjectId}/openapi` : "#"}
            download
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300"
            title="Baixar especificação OpenAPI 3.0 (Swagger)"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            OpenAPI
          </a>

          <button
            onClick={handleExportProject}
            disabled={!activeProjectId || endpoints.length === 0}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </button>
        </div>
      </header>

      {/* Main 3-column workbench */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left Sidebar: Endpoints & Stateful Collections */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-zinc-800/80 flex flex-col min-h-0">
          {/* Mode Toggle */}
          <div className="px-3 pt-3 pb-2 flex gap-1 border-b border-zinc-800/60">
            <button
              onClick={() => setSidebarMode("endpoints")}
              className={`flex-1 h-7 rounded text-xs font-medium transition-colors cursor-pointer ${
                sidebarMode === "endpoints"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              Rotas ({endpoints.length})
            </button>
            <button
              onClick={() => setSidebarMode("collections")}
              className={`flex-1 h-7 rounded text-xs font-medium transition-colors cursor-pointer ${
                sidebarMode === "collections"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              Banco CRUD ({collections.length})
            </button>
          </div>

          {sidebarMode === "endpoints" ? (
            <>
              <div className="p-3 border-b border-zinc-800/60 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar rotas..."
                    className="w-full h-8 rounded-md border border-zinc-800/80 bg-zinc-900/60 pl-8 pr-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleCreateEndpoint}
                  disabled={!activeProjectId}
                  title="Novo endpoint"
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {loading ? (
                  <div className="p-4 text-xs text-zinc-500">Carregando...</div>
                ) : filteredEndpoints.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    {searchQuery
                      ? "Nenhuma rota encontrada."
                      : "Crie o primeiro endpoint para começar."}
                  </div>
                ) : (
                  filteredEndpoints.map((ep) => {
                    const isSelected = ep.id === activeEndpointId;
                    return (
                      <div
                        key={ep.id}
                        onClick={() => setActiveEndpointId(ep.id)}
                        className={`group flex items-center justify-between gap-2 rounded-md px-2.5 py-2 cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-zinc-900 text-zinc-100"
                            : "text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              ep.enabled
                                ? METHOD_DOTS[ep.method] || "bg-zinc-500"
                                : "bg-zinc-700"
                            }`}
                          />
                          <span
                            className={`text-[10px] font-mono font-semibold w-10 shrink-0 ${
                              METHOD_COLORS[ep.method] || "text-zinc-400"
                            }`}
                          >
                            {ep.method}
                          </span>
                          <span className="text-xs font-mono truncate">
                            {ep.path}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-zinc-500 mr-0.5">
                            {ep.statusCode}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateEndpoint(ep);
                            }}
                            title="Duplicar endpoint"
                            className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-zinc-200 p-0.5 cursor-pointer"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteEndpoint(ep.id);
                            }}
                            title="Excluir endpoint"
                            className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              <form
                onSubmit={handleCreateCollection}
                className="p-3 border-b border-zinc-800/60 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="Nova coleção (ex: tasks)"
                  className="flex-1 min-w-0 h-8 rounded-md border border-zinc-800/80 bg-zinc-900/60 px-2.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!activeProjectId || !newCollectionName.trim()}
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Criar
                </button>
              </form>

              <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {collections.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    Crie uma coleção para gerar automaticamente GET, POST, PATCH e DELETE com persistência real.
                  </div>
                ) : (
                  collections.map((col) => {
                    const isSelected = col.id === activeCollectionId;
                    return (
                      <div
                        key={col.id}
                        onClick={() => setActiveCollectionId(col.id)}
                        className={`group flex items-center justify-between gap-2 rounded-md px-2.5 py-2 cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-zinc-900 text-zinc-100"
                            : "text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200"
                        }`}
                      >
                        <span className="text-xs font-mono truncate">
                          /{col.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                            {col.records.length}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCollection(col.id);
                            }}
                            title="Excluir coleção"
                            className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </aside>

        {/* Center Panel: Endpoint Editor or Stateful Collection */}
        <main className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-zinc-800/80 flex flex-col min-h-0 min-w-0">
          {sidebarMode === "collections" && activeProjectId ? (
            <CollectionsPanel
              projectId={activeProjectId}
              origin={origin}
              collection={activeCollection}
              onRefresh={() => loadProjectDetails(activeProjectId)}
            />
          ) : !activeEndpoint ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-medium text-zinc-300">
                Nenhum endpoint selecionado
              </p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Selecione uma rota na lista ao lado ou clique em Novo para criar um endpoint JSON.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Signature Unified URL & Action Bar */}
              <div className="p-4 border-b border-zinc-800/80 space-y-3">
                <div className="flex items-center gap-2">
                  <CustomSelect
                    value={method}
                    onChange={(val) => setMethod(val)}
                    options={HTTP_METHODS.map((m) => ({
                      value: m,
                      label: m,
                      dotClassName: METHOD_DOTS[m],
                      labelClassName: `font-mono font-semibold ${METHOD_COLORS[m]}`,
                    }))}
                    className="w-[104px] shrink-0"
                    menuClassName="min-w-[130px]"
                  />

                  <input
                    type="text"
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    placeholder="/users/:id"
                    className="flex-1 min-w-0 h-9 rounded-md border border-zinc-800 bg-zinc-900/70 px-3 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                  />

                  <button
                    onClick={handleSaveEndpoint}
                    disabled={saving || (!isDirty && !savedNotice)}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium disabled:opacity-40 cursor-pointer shrink-0 transition-opacity"
                  >
                    {isDirty && !saving && !savedNotice && (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    )}
                    {savedNotice ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Salvo
                      </>
                    ) : saving ? (
                      "Salvando..."
                    ) : (
                      "Salvar"
                    )}
                  </button>
                </div>

                {/* Live URL + Quick Controls */}
                <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-800/70 bg-zinc-900/40 px-3 py-1.5">
                  <span className="text-[11px] font-mono text-zinc-400 truncate">
                    {fullMockUrl}
                  </span>
                  <button
                    onClick={() => copyText("url", fullMockUrl)}
                    className="shrink-0 inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  >
                    {copiedKey === "url" ? (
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

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500">Status</span>
                    <CustomSelect
                      size="sm"
                      value={String(statusCode)}
                      onChange={(val) => setStatusCode(Number(val))}
                      options={STATUS_PRESETS.map((s) => ({
                        value: String(s.code),
                        label: String(s.code),
                        sublabel: s.label.replace(/^\d+\s*/, ""),
                        labelClassName: `font-mono font-semibold tabular-nums ${statusColor(
                          s.code
                        )}`,
                      }))}
                      className="w-[92px]"
                      menuClassName="min-w-[195px]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500">Delay</span>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        step={50}
                        value={delayMs}
                        onChange={(e) => setDelayMs(Number(e.target.value) || 0)}
                        className="h-7 w-20 rounded border border-zinc-800 bg-zinc-900 pl-2 pr-6 text-xs font-mono tabular-nums text-zinc-200 focus:border-zinc-600 focus:outline-none"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500">
                        ms
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2" title="Chaos Mode: % de requisições que retornam 503 aleatoriamente">
                    <span className="text-zinc-500">Falha</span>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={10}
                        value={errorRate}
                        onChange={(e) =>
                          setErrorRate(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                        }
                        className={`h-7 w-16 rounded border border-zinc-800 bg-zinc-900 pl-2 pr-5 text-xs font-mono tabular-nums focus:border-zinc-600 focus:outline-none ${
                          errorRate > 0 ? "text-rose-400" : "text-zinc-200"
                        }`}
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500">
                        %
                      </span>
                    </div>
                  </div>

                  <label className="ml-auto inline-flex items-center gap-2 text-zinc-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => setEnabled(e.target.checked)}
                      className="accent-zinc-200"
                    />
                    Ativo
                  </label>
                </div>

                {(method === "POST" || method === "PUT" || method === "PATCH") && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-zinc-500 shrink-0">
                      Obrigatórios (422)
                    </span>
                    <input
                      type="text"
                      value={requiredFields}
                      onChange={(e) => setRequiredFields(e.target.value)}
                      placeholder="Ex: name, email, price (separados por vírgula)"
                      className="flex-1 h-7 rounded border border-zinc-800 bg-zinc-900/60 px-2.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Editor Tabs */}
              <div className="px-4 border-b border-zinc-800/80 flex items-center justify-between">
                <div className="flex gap-4">
                  <button
                    onClick={() => setEditorTab("body")}
                    className={`py-2.5 text-xs font-medium border-b transition-colors cursor-pointer ${
                      editorTab === "body"
                        ? "border-zinc-100 text-zinc-100"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    Resposta JSON
                  </button>
                  <button
                    onClick={() => setEditorTab("rules")}
                    className={`py-2.5 text-xs font-medium border-b transition-colors cursor-pointer ${
                      editorTab === "rules"
                        ? "border-zinc-100 text-zinc-100"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    Regras{rules.length > 0 ? ` (${rules.length})` : ""}
                  </button>
                  <button
                    onClick={() => setEditorTab("webhook")}
                    className={`py-2.5 text-xs font-medium border-b transition-colors cursor-pointer ${
                      editorTab === "webhook"
                        ? "border-zinc-100 text-zinc-100"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    Webhook{webhookUrl.trim() ? " ●" : ""}
                  </button>
                  <button
                    onClick={() => setEditorTab("headers")}
                    className={`py-2.5 text-xs font-medium border-b transition-colors cursor-pointer ${
                      editorTab === "headers"
                        ? "border-zinc-100 text-zinc-100"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    Headers
                  </button>
                  <button
                    onClick={() => setEditorTab("snippets")}
                    className={`inline-flex items-center gap-1.5 py-2.5 text-xs font-medium border-b transition-colors cursor-pointer ${
                      editorTab === "snippets"
                        ? "border-zinc-100 text-zinc-100"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Snippets
                  </button>
                </div>

                {editorTab === "body" && (
                  <div className="flex items-center gap-3 text-[11px]">
                    <span
                      className={
                        jsonValidation.valid ? "text-zinc-500" : "text-amber-400"
                      }
                    >
                      {jsonValidation.valid ? "JSON válido" : "JSON inválido"}
                    </span>
                    <button
                      onClick={handleFormatJson}
                      className="text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    >
                      Formatar
                    </button>
                  </div>
                )}
              </div>

              {/* Editor Content */}
              <div className="flex-1 flex flex-col p-4 min-h-0 overflow-y-auto">
                {editorTab === "body" && (
                  <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-zinc-500 mr-1">Inserir:</span>
                      {TEMPLATE_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => insertTemplateChip(chip)}
                          className="rounded border border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 hover:text-zinc-100 px-1.5 py-0.5 text-[11px] font-mono text-zinc-400 cursor-pointer transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setResponseBody(FAKER_LIST_PRESET)}
                        title="Substituir por exemplo de lista dinâmica com 5 itens Faker"
                        className="ml-auto rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200 cursor-pointer transition-colors"
                      >
                        Preset Lista Faker
                      </button>
                    </div>
                    <textarea
                      ref={bodyTextareaRef}
                      value={responseBody}
                      onChange={(e) => setResponseBody(e.target.value)}
                      spellCheck={false}
                      className="flex-1 w-full rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5 text-[12px] font-mono text-zinc-200 leading-5 focus:border-zinc-600 focus:outline-none resize-none"
                    />
                  </div>
                )}

                {editorTab === "rules" && (
                  <div className="flex-1 flex flex-col gap-3 min-h-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-zinc-500">
                        Retorne status e JSON diferentes conforme header, query ou parâmetro de rota.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setRules((prev) => [
                            ...prev,
                            {
                              id: crypto.randomUUID().slice(0, 8),
                              enabled: true,
                              target: "header",
                              key: "Authorization",
                              operator: "missing",
                              value: "",
                              statusCode: 401,
                              responseBody: JSON.stringify(
                                { error: "Unauthorized", message: "Header Authorization ausente" },
                                null,
                                2
                              ),
                            },
                          ])
                        }
                        className="shrink-0 h-7 px-2.5 inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Nova regra
                      </button>
                    </div>

                    {rules.length === 0 ? (
                      <div className="rounded-md border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                        Nenhuma regra configurada. Exemplo: retornar 401 quando o header{" "}
                        <code className="text-zinc-300">Authorization</code> estiver ausente.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {rules.map((rule, idx) => (
                          <div
                            key={rule.id}
                            className="rounded-md border border-zinc-800/80 bg-zinc-950 p-3 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={rule.enabled}
                                onChange={(e) =>
                                  setRules((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, enabled: e.target.checked } : r
                                    )
                                  )
                                }
                                className="accent-zinc-200"
                              />
                              <span className="text-zinc-500">Se</span>
                              <CustomSelect
                                size="sm"
                                value={rule.target}
                                onChange={(val) =>
                                  setRules((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            target: val as MockRuleItem["target"],
                                          }
                                        : r
                                    )
                                  )
                                }
                                options={[
                                  { value: "header", label: "header" },
                                  { value: "query", label: "query" },
                                  { value: "param", label: "param" },
                                ]}
                                className="w-[88px]"
                                menuClassName="min-w-[110px]"
                              />
                              <input
                                type="text"
                                value={rule.key}
                                onChange={(e) =>
                                  setRules((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, key: e.target.value } : r
                                    )
                                  )
                                }
                                placeholder="Authorization"
                                className="h-7 w-32 rounded border border-zinc-800 bg-zinc-900 px-2 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                              />
                              <CustomSelect
                                size="sm"
                                value={rule.operator}
                                onChange={(val) =>
                                  setRules((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            operator: val as MockRuleItem["operator"],
                                          }
                                        : r
                                    )
                                  )
                                }
                                options={[
                                  { value: "equals", label: "igual a" },
                                  { value: "not_equals", label: "diferente de" },
                                  { value: "contains", label: "contém" },
                                  { value: "exists", label: "existe" },
                                  { value: "missing", label: "ausente" },
                                ]}
                                className="w-[112px]"
                                menuClassName="min-w-[130px]"
                              />
                              {rule.operator !== "exists" && rule.operator !== "missing" && (
                                <input
                                  type="text"
                                  value={rule.value}
                                  onChange={(e) =>
                                    setRules((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, value: e.target.value } : r
                                      )
                                    )
                                  }
                                  placeholder="valor"
                                  className="h-7 flex-1 min-w-[90px] rounded border border-zinc-800 bg-zinc-900 px-2 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setRules((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="ml-auto text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                                title="Remover regra"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-zinc-500">Então retornar</span>
                              <CustomSelect
                                size="sm"
                                value={String(rule.statusCode)}
                                onChange={(val) =>
                                  setRules((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, statusCode: Number(val) }
                                        : r
                                    )
                                  )
                                }
                                options={STATUS_PRESETS.map((s) => ({
                                  value: String(s.code),
                                  label: String(s.code),
                                  sublabel: s.label.replace(/^\d+\s*/, ""),
                                  labelClassName: `font-mono font-semibold tabular-nums ${statusColor(
                                    s.code
                                  )}`,
                                }))}
                                className="w-[92px]"
                                menuClassName="min-w-[195px]"
                              />
                            </div>

                            <textarea
                              rows={3}
                              value={rule.responseBody}
                              onChange={(e) =>
                                setRules((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, responseBody: e.target.value } : r
                                  )
                                )
                              }
                              spellCheck={false}
                              className="w-full rounded border border-zinc-800/80 bg-zinc-900/50 p-2 text-[11px] font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none resize-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {editorTab === "webhook" && (
                  <div className="flex-1 flex flex-col gap-3 min-h-0">
                    <p className="text-xs text-zinc-500">
                      Dispara um <code className="text-zinc-300">POST</code> assíncrono para a URL abaixo após responder este endpoint (ideal para simular callbacks de Pix, Stripe e filas).
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        placeholder="https://webhook.site/seu-id"
                        className="sm:col-span-9 h-8 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                      />
                      <div className="sm:col-span-3 relative">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          step={250}
                          value={webhookDelayMs}
                          onChange={(e) => setWebhookDelayMs(Number(e.target.value) || 0)}
                          className="w-full h-8 rounded-md border border-zinc-800 bg-zinc-900/70 pl-2.5 pr-7 text-xs font-mono tabular-nums text-zinc-100 focus:border-zinc-600 focus:outline-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500">
                          ms
                        </span>
                      </div>
                    </div>
                    <div className="flex-1 flex flex-col gap-1 min-h-0">
                      <span className="text-[11px] text-zinc-500">
                        Payload JSON do Webhook (aceita Faker e {"{{uuid}}"})
                      </span>
                      <textarea
                        value={webhookBody}
                        onChange={(e) => setWebhookBody(e.target.value)}
                        spellCheck={false}
                        className="flex-1 w-full rounded-md border border-zinc-800/80 bg-zinc-950 p-3 text-xs font-mono text-zinc-200 leading-5 focus:border-zinc-600 focus:outline-none resize-none"
                      />
                    </div>
                  </div>
                )}

                {editorTab === "headers" && (
                  <div className="flex-1 flex flex-col gap-2 min-h-0">
                    <p className="text-xs text-zinc-500">
                      Headers HTTP devolvidos na resposta (formato JSON).
                    </p>
                    <textarea
                      value={headersJson}
                      onChange={(e) => setHeadersJson(e.target.value)}
                      spellCheck={false}
                      className="flex-1 w-full rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5 text-[12px] font-mono text-zinc-200 leading-5 focus:border-zinc-600 focus:outline-none resize-none"
                    />
                  </div>
                )}

                {editorTab === "snippets" && (
                  <div className="space-y-3">
                    <div className="rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-zinc-300">cURL</span>
                        <button
                          onClick={() => copyText("curl", curlSnippet)}
                          className="text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                        >
                          {copiedKey === "curl" ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-zinc-400 overflow-x-auto whitespace-pre-wrap leading-5">
                        {curlSnippet}
                      </pre>
                    </div>

                    <div className="rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-zinc-300">
                          JavaScript (fetch)
                        </span>
                        <button
                          onClick={() => copyText("fetch", fetchSnippet)}
                          className="text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                        >
                          {copiedKey === "fetch" ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-zinc-400 overflow-x-auto whitespace-pre-wrap leading-5">
                        {fetchSnippet}
                      </pre>
                    </div>

                    <div className="rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-zinc-300">
                          TypeScript Interface
                        </span>
                        <button
                          onClick={() => copyText("ts", tsAndZod.ts)}
                          className="text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                        >
                          {copiedKey === "ts" ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-sky-300/90 overflow-x-auto whitespace-pre-wrap leading-5">
                        {tsAndZod.ts}
                      </pre>
                    </div>

                    <div className="rounded-md border border-zinc-800/80 bg-zinc-950 p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-zinc-300">
                          Zod Schema
                        </span>
                        <button
                          onClick={() => copyText("zod", tsAndZod.zod)}
                          className="text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                        >
                          {copiedKey === "zod" ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-emerald-300/90 overflow-x-auto whitespace-pre-wrap leading-5">
                        {tsAndZod.zod}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Right Panel: Live Tester & Request Inspector */}
        <section className="lg:col-span-4 flex flex-col min-h-0 min-w-0 bg-zinc-950/60">
          <div className="px-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div className="flex gap-4">
              <button
                onClick={() => setRightTab("tester")}
                className={`py-3 text-xs font-medium border-b transition-colors cursor-pointer ${
                  rightTab === "tester"
                    ? "border-zinc-100 text-zinc-100"
                    : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Testador
              </button>
              <button
                onClick={() => setRightTab("logs")}
                className={`inline-flex items-center gap-1.5 py-3 text-xs font-medium border-b transition-colors cursor-pointer ${
                  rightTab === "logs"
                    ? "border-zinc-100 text-zinc-100"
                    : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Logs
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  {logs.length}
                </span>
              </button>
            </div>

            {rightTab === "logs" && activeProjectId && (
              <div className="flex items-center gap-1">
                {logs.length > 0 && (
                  <button
                    onClick={handleClearLogs}
                    className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                    title="Limpar logs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={() => loadProjectDetails(activeProjectId)}
                  className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
                  title="Atualizar logs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {rightTab === "tester" ? (
            <div className="flex-1 p-4 flex flex-col gap-3 min-h-0 overflow-y-auto">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={testPathOverride}
                  onChange={(e) => setTestPathOverride(e.target.value)}
                  placeholder="/products/42 ou https://api.real.com/..."
                  className="flex-1 min-w-0 h-9 rounded-md border border-zinc-800 bg-zinc-900/70 px-3 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                />
                <button
                  onClick={handleTestEndpoint}
                  disabled={testing || (!activeEndpoint && !/^https?:\/\//i.test(testUrl))}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Play className="h-3 w-3 fill-current" />
                  {testing ? "Enviando..." : "Enviar"}
                </button>
              </div>

              {/* Auth Helper (Bruno-style) */}
              <div className="flex items-center gap-2">
                <CustomSelect
                  size="sm"
                  value={authType}
                  onChange={(val) => setAuthType(val as "none" | "bearer" | "apikey")}
                  options={[
                    { value: "none", label: "Sem Auth" },
                    { value: "bearer", label: "Bearer" },
                    { value: "apikey", label: "API Key" },
                  ]}
                  className="w-[100px] shrink-0"
                  menuClassName="min-w-[120px]"
                />
                {authType !== "none" && (
                  <input
                    type="text"
                    value={authToken}
                    onChange={(e) => setAuthToken(e.target.value)}
                    placeholder={authType === "bearer" ? "{{token}}" : "Sua API Key"}
                    className="flex-1 h-7 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-2.5 text-[11px] font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none"
                  />
                )}
                <input
                  type="text"
                  value={assertExpectedStatus}
                  onChange={(e) => setAssertExpectedStatus(e.target.value)}
                  placeholder="Assert HTTP"
                  title="Status esperado (ex: 200)"
                  className="w-24 h-7 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-2 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={assertMaxMs}
                  onChange={(e) => setAssertMaxMs(e.target.value)}
                  placeholder="Max ms"
                  title="Latência máxima em ms (ex: 500)"
                  className="w-20 h-7 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-2 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                />
              </div>

              {/* Assert Results */}
              {testResult && (assertExpectedStatus.trim() || assertMaxMs.trim()) && (
                <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                  {assertExpectedStatus.trim() && (() => {
                    const pass = testResult.status === Number(assertExpectedStatus);
                    return (
                      <span
                        className={`rounded px-2 py-0.5 border ${
                          pass
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-400"
                        }`}
                      >
                        {pass ? "PASS" : "FAIL"} status == {assertExpectedStatus}
                      </span>
                    );
                  })()}
                  {assertMaxMs.trim() && (() => {
                    const pass = testResult.durationMs <= Number(assertMaxMs);
                    return (
                      <span
                        className={`rounded px-2 py-0.5 border ${
                          pass
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-400"
                        }`}
                      >
                        {pass ? "PASS" : "FAIL"} {testResult.durationMs}ms &lt;= {assertMaxMs}ms
                      </span>
                    );
                  })()}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={testHeaderKey}
                  onChange={(e) => setTestHeaderKey(e.target.value)}
                  placeholder="Header (ex: Authorization)"
                  className="h-8 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-2.5 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={testHeaderVal}
                  onChange={(e) => setTestHeaderVal(e.target.value)}
                  placeholder="Valor (ex: Bearer token)"
                  className="h-8 rounded-md border border-zinc-800/80 bg-zinc-900/50 px-2.5 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
                />
              </div>

              {method !== "GET" && method !== "DELETE" && (
                <div className="space-y-1">
                  <span className="text-[11px] text-zinc-500">Request Body</span>
                  <textarea
                    rows={4}
                    value={testReqBody}
                    onChange={(e) => setTestReqBody(e.target.value)}
                    spellCheck={false}
                    className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-2.5 text-xs font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none resize-none"
                  />
                </div>
              )}

              {/* Live Response Box (Moment #2: Syntax Highlighted JSON) */}
              <div className="flex-1 flex flex-col rounded-md border border-zinc-800/80 bg-[#0c0c0f] overflow-hidden min-h-[240px]">
                <div className="px-3 py-2 border-b border-zinc-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setResponseSubTab("body")}
                      className={`text-[11px] font-medium cursor-pointer ${
                        responseSubTab === "body"
                          ? "text-zinc-100"
                          : "text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      Body
                    </button>
                    <button
                      onClick={() => setResponseSubTab("headers")}
                      className={`text-[11px] font-medium cursor-pointer ${
                        responseSubTab === "headers"
                          ? "text-zinc-100"
                          : "text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      Headers
                      {testResult
                        ? ` (${Object.keys(testResult.headers).length})`
                        : ""}
                    </button>
                  </div>

                  {testResult && (
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className={statusColor(testResult.status)}>
                        {testResult.status}
                      </span>
                      <span className="text-zinc-400">{testResult.durationMs}ms</span>
                      <span className="text-zinc-500">
                        {formatBytes(testResult.bytes)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex-1 p-3.5 overflow-auto">
                  {!testResult ? (
                    <p className="text-xs text-zinc-500">
                      Pressione <span className="font-mono text-zinc-400">Enviar</span> ou{" "}
                      <span className="font-mono text-zinc-400">⌘↵</span> para inspecionar a resposta ao vivo.
                    </p>
                  ) : responseSubTab === "body" ? (
                    <motion.div
                      key={`${testResult.status}-${testResult.durationMs}-${testResult.bytes}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                    >
                      {testResult.isJson ? (
                        <JsonHighlight code={testResult.body} />
                      ) : (
                        <pre className="text-xs font-mono text-zinc-300 whitespace-pre-wrap">
                          {testResult.body || "(sem conteúdo)"}
                        </pre>
                      )}
                    </motion.div>
                  ) : (
                    <div className="space-y-1.5 font-mono text-[11px]">
                      {Object.entries(testResult.headers).map(([k, v]) => (
                        <div key={k} className="grid grid-cols-12 gap-2">
                          <span className="col-span-5 text-zinc-500 truncate">{k}</span>
                          <span className="col-span-7 text-zinc-300 break-all">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 p-3 overflow-y-auto space-y-1.5">
              {logs.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  Nenhuma chamada registrada ainda.
                </div>
              ) : (
                logs.map((log) => {
                  const isOpen = expandedLogId === log.id;
                  return (
                    <div
                      key={log.id}
                      className="rounded-md border border-zinc-800/70 bg-zinc-900/30 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                        className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-xs hover:bg-zinc-900/60 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isOpen ? (
                            <ChevronDown className="h-3 w-3 text-zinc-500 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 text-zinc-500 shrink-0" />
                          )}
                          <span
                            className={`text-[10px] font-mono font-semibold shrink-0 ${
                              METHOD_COLORS[log.method] || "text-zinc-400"
                            }`}
                          >
                            {log.method}
                          </span>
                          <span className="font-mono text-zinc-200 truncate">
                            {log.path}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px] tabular-nums">
                          <span className={statusColor(log.statusCode)}>
                            {log.statusCode}
                          </span>
                          <span className="text-zinc-500">{log.durationMs}ms</span>
                          <span className="text-zinc-600 hidden sm:inline">
                            {formatTime(log.createdAt)}
                          </span>
                        </div>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.16, ease: "easeOut" }}
                            className="overflow-hidden"
                          >
                            <div className="px-3 pb-3 pt-1 border-t border-zinc-800/60 space-y-2 text-[11px] font-mono">
                              {log.queryJson && log.queryJson !== "{}" && (
                                <div>
                                  <div className="text-zinc-500 mb-0.5">Query</div>
                                  <pre className="text-zinc-300 bg-zinc-950 rounded p-2 overflow-x-auto">
                                    {log.queryJson}
                                  </pre>
                                </div>
                              )}
                              {log.requestBody && (
                                <div>
                                  <div className="text-zinc-500 mb-0.5">Body</div>
                                  <pre className="text-zinc-300 bg-zinc-950 rounded p-2 overflow-x-auto whitespace-pre-wrap">
                                    {log.requestBody}
                                  </pre>
                                </div>
                              )}
                              {log.requestHeadersJson && (
                                <div>
                                  <div className="text-zinc-500 mb-0.5">Headers</div>
                                  <pre className="text-zinc-400 bg-zinc-950 rounded p-2 overflow-x-auto max-h-32">
                                    {log.requestHeadersJson}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>
      </div>

      {/* Runner Modal */}
      <RunnerModal
        open={runnerOpen}
        onClose={() => setRunnerOpen(false)}
        origin={origin}
        projectId={activeProjectId}
        projectName={activeProject?.name || "mock-api"}
        endpoints={endpoints}
      />

      {/* Environments Modal */}
      {envOpen && (
        <div
          onClick={() => setEnvOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">
                  Variáveis de Ambiente (Env)
                </h2>
                <p className="text-xs text-zinc-500">
                  Use {"{{chave}}"} na URL, Auth, Headers ou Body do Testador.
                </p>
              </div>
              <button
                onClick={() => setEnvOpen(false)}
                className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <textarea
                rows={7}
                value={envVarsText}
                onChange={(e) => setEnvVarsText(e.target.value)}
                spellCheck={false}
                className="w-full rounded-md border border-zinc-800 bg-zinc-900/60 p-3 text-xs font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none resize-none"
              />
              <div className="flex justify-end">
                <button
                  onClick={() => setEnvOpen(false)}
                  className="h-8 px-4 rounded bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 cursor-pointer"
                >
                  Pronto
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Guide Modal */}
      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        origin={origin}
        projectId={activeProjectId}
      />

      {/* Proxy Modal */}
      {proxyOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">
                  Proxy Mode (Passthrough)
                </h2>
                <p className="text-xs text-zinc-500">
                  Rotas não mockadas serão encaminhadas para esta URL base.
                </p>
              </div>
              <button
                onClick={() => setProxyOpen(false)}
                className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">URL de destino</label>
                <input
                  type="url"
                  value={proxyUrlInput}
                  onChange={(e) => setProxyUrlInput(e.target.value)}
                  placeholder="https://jsonplaceholder.typicode.com"
                  className="w-full h-9 rounded-md border border-zinc-800 bg-zinc-900/70 px-3 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                />
                <p className="text-[11px] text-zinc-500">
                  Deixe vazio para desativar o proxy.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setProxyOpen(false)}
                  className="h-8 px-3 rounded border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveProxy}
                  disabled={savingProxy}
                  className="h-8 px-4 rounded bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 disabled:opacity-40 cursor-pointer"
                >
                  {savingProxy ? "Salvando..." : "Salvar Proxy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resource Generator Modal */}
      {genOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">
                  Gerador Rápido de Recursos
                </h2>
                <p className="text-xs text-zinc-500">
                  Crie 5 rotas REST completas com Faker.js em 1 clique — 100% local.
                </p>
              </div>
              <button
                onClick={() => setGenOpen(false)}
                className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">
                  Presets prontos
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "auth", label: "Auth (JWT)", sub: "login, me, refresh" },
                    { key: "users", label: "Users CRUD", sub: "5 rotas + Faker" },
                    { key: "tasks", label: "Tasks / Kanban", sub: "5 rotas + status" },
                    { key: "orders", label: "E-commerce Orders", sub: "5 rotas + valores" },
                    { key: "graphql", label: "GraphQL Mock", sub: "GetUsers & CreateOrder" },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={generating}
                      onClick={() => handleGenerate({ preset: item.key })}
                      className="text-left rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-900 hover:border-zinc-700 p-2.5 cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-medium text-zinc-200">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-zinc-500">{item.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-800/80 pt-3 space-y-2">
                <label className="text-xs font-medium text-zinc-300 block">
                  Ou gere por DSL (recurso: campo1, campo2...)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={genDsl}
                    onChange={(e) => setGenDsl(e.target.value)}
                    placeholder="customers: name, email, company, city"
                    className="flex-1 h-9 rounded-md border border-zinc-800 bg-zinc-900/70 px-3 text-xs font-mono text-zinc-100 focus:border-zinc-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generating || !genDsl.trim()}
                    onClick={() => handleGenerate({ dsl: genDsl })}
                    className="h-9 px-3.5 rounded-md bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    {generating ? "Gerando..." : "Gerar CRUD"}
                  </button>
                </div>
                {genError && <p className="text-xs text-rose-400">{genError}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-lg border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">
                  Importar Endpoints
                </h2>
                <p className="text-xs text-zinc-500">
                  Cole uma spec OpenAPI 3.x, Postman Collection v2.1 ou qualquer JSON.
                </p>
              </div>
              <button
                onClick={() => setImportOpen(false)}
                className="text-zinc-500 hover:text-zinc-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <textarea
                rows={12}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'{\n  "openapi": "3.0.0",\n  "paths": {\n    "/orders/{id}": { "get": { "responses": { "200": { ... } } } }\n  }\n}'}
                spellCheck={false}
                className="w-full rounded-md border border-zinc-800 bg-zinc-900/60 p-3 text-xs font-mono text-zinc-200 focus:border-zinc-600 focus:outline-none resize-none"
              />

              {importError && (
                <p className="text-xs text-rose-400">{importError}</p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setImportOpen(false)}
                  className="h-8 px-3 rounded border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleImportSubmit}
                  disabled={importing || !importText.trim()}
                  className="h-8 px-4 rounded bg-zinc-100 hover:bg-white text-xs font-medium text-zinc-950 disabled:opacity-40 cursor-pointer"
                >
                  {importing ? "Importando..." : "Importar rotas"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
