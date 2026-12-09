export function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return "/";
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.length > 1 && withLeading.endsWith("/")
    ? withLeading.slice(0, -1)
    : withLeading;
}

export interface MatchResult {
  matched: boolean;
  exact: boolean;
  params: Record<string, string>;
}

export function matchPath(pattern: string, actualPath: string): MatchResult {
  const normPattern = normalizePath(pattern);
  const normActual = normalizePath(actualPath);

  if (normPattern === normActual) {
    return { matched: true, exact: true, params: {} };
  }

  const patternParts = normPattern.split("/").filter(Boolean);
  const actualParts = normActual.split("/").filter(Boolean);

  if (patternParts.length !== actualParts.length) {
    return { matched: false, exact: false, params: {} };
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternParts.length; i++) {
    const p = patternParts[i];
    const a = actualParts[i];

    if (p.startsWith(":")) {
      params[p.slice(1)] = decodeURIComponent(a);
    } else if (p.startsWith("{") && p.endsWith("}")) {
      params[p.slice(1, -1)] = decodeURIComponent(a);
    } else if (p !== a) {
      return { matched: false, exact: false, params: {} };
    }
  }

  return { matched: true, exact: false, params };
}

export function renderResponseTemplate(
  template: string,
  params: Record<string, string>,
  query: Record<string, string>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (full, key: string) => {
    if (key === "uuid") return crypto.randomUUID();
    if (key === "timestamp") return String(Date.now());
    if (key === "isoDate") return new Date().toISOString();
    if (key.startsWith("param.")) {
      const paramName = key.slice(6);
      return paramName in params ? params[paramName] : full;
    }
    if (key.startsWith("query.")) {
      const queryName = key.slice(6);
      return queryName in query ? query[queryName] : full;
    }
    return full;
  });
}
