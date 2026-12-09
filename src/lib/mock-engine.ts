import { faker } from "@faker-js/faker";

export type RuleTarget = "header" | "query" | "param";
export type RuleOperator = "equals" | "not_equals" | "contains" | "exists" | "missing";

export interface MockRule {
  id: string;
  enabled: boolean;
  target: RuleTarget;
  key: string;
  operator: RuleOperator;
  value: string;
  statusCode: number;
  responseBody: string;
}

export function parseRules(rulesJson: string | null | undefined): MockRule[] {
  if (!rulesJson) return [];
  try {
    const parsed = JSON.parse(rulesJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function evaluateRules(
  rules: MockRule[],
  ctx: {
    headers: Record<string, string>;
    query: Record<string, string>;
    params: Record<string, string>;
  }
): MockRule | null {
  for (const rule of rules) {
    if (!rule.enabled || !rule.key.trim()) continue;

    const lookupKey =
      rule.target === "header" ? rule.key.trim().toLowerCase() : rule.key.trim();

    let actual: string | undefined;
    if (rule.target === "header") {
      actual = ctx.headers[lookupKey];
    } else if (rule.target === "query") {
      actual = ctx.query[lookupKey];
    } else if (rule.target === "param") {
      actual = ctx.params[lookupKey];
    }

    const exists = actual !== undefined && actual !== "";
    const expected = rule.value ?? "";

    let matched = false;
    switch (rule.operator) {
      case "exists":
        matched = exists;
        break;
      case "missing":
        matched = !exists;
        break;
      case "equals":
        matched = exists && actual === expected;
        break;
      case "not_equals":
        matched = !exists || actual !== expected;
        break;
      case "contains":
        matched = exists && actual!.toLowerCase().includes(expected.toLowerCase());
        break;
    }

    if (matched) return rule;
  }

  return null;
}

function resolveFakerExpression(expr: string): string | null {
  const parts = expr.split(".");
  if (parts.length !== 2) return null;
  const [modName, fnName] = parts;
  const mod = (faker as unknown as Record<string, Record<string, unknown>>)[modName];
  if (!mod || typeof mod[fnName] !== "function") return null;

  try {
    const val = (mod[fnName] as () => unknown)();
    return String(val);
  } catch {
    return null;
  }
}

function replacePlaceholdersInString(
  str: string,
  params: Record<string, string>,
  query: Record<string, string>,
  headers: Record<string, string>,
  index?: number
): string {
  return str.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (full, key: string) => {
    if (key === "uuid") return crypto.randomUUID();
    if (key === "timestamp") return String(Date.now());
    if (key === "isoDate") return new Date().toISOString();
    if (key === "index" && index !== undefined) return String(index);
    if (key.startsWith("param.")) {
      const k = key.slice(6);
      return k in params ? params[k] : full;
    }
    if (key.startsWith("query.")) {
      const k = key.slice(6);
      return k in query ? query[k] : full;
    }
    if (key.startsWith("header.")) {
      const k = key.slice(7).toLowerCase();
      return k in headers ? headers[k] : full;
    }
    if (key.startsWith("faker.")) {
      const resolved = resolveFakerExpression(key.slice(6));
      return resolved !== null ? resolved : full;
    }
    return full;
  });
}

function renderJsonNode(
  node: unknown,
  params: Record<string, string>,
  query: Record<string, string>,
  headers: Record<string, string>,
  index?: number
): unknown {
  if (typeof node === "string") {
    return replacePlaceholdersInString(node, params, query, headers, index);
  }

  if (Array.isArray(node)) {
    return node.map((item, idx) =>
      renderJsonNode(item, params, query, headers, idx)
    );
  }

  if (node && typeof node === "object") {
    const record = node as Record<string, unknown>;

    // Dynamic array expansion: { "$repeat": 5, "$item": { ... } }
    if (
      typeof record.$repeat === "number" &&
      "$item" in record &&
      Object.keys(record).length <= 2
    ) {
      const count = Math.min(100, Math.max(0, Math.floor(record.$repeat)));
      const result: unknown[] = [];
      for (let i = 0; i < count; i++) {
        result.push(renderJsonNode(record.$item, params, query, headers, i + 1));
      }
      return result;
    }

    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      out[k] = renderJsonNode(v, params, query, headers, index);
    }
    return out;
  }

  return node;
}

export function renderDynamicResponse(
  template: string,
  params: Record<string, string>,
  query: Record<string, string>,
  headers: Record<string, string>
): string {
  try {
    const parsed = JSON.parse(template);
    const rendered = renderJsonNode(parsed, params, query, headers);
    return JSON.stringify(rendered, null, 2);
  } catch {
    return replacePlaceholdersInString(template, params, query, headers);
  }
}
