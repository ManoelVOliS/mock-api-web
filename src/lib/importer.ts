import { normalizePath } from "./path-matcher";

export interface ImportedEndpointDraft {
  method: string;
  path: string;
  statusCode: number;
  responseBody: string;
}

export interface ImportParseResult {
  format: "openapi" | "postman" | "json";
  endpoints: ImportedEndpointDraft[];
}

const VALID_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

function sampleFromSchema(schema: Record<string, unknown> | undefined): unknown {
  if (!schema || typeof schema !== "object") return { ok: true };
  if ("example" in schema && schema.example !== undefined) return schema.example;

  const type = schema.type;
  if (type === "string") {
    if (schema.format === "uuid") return "{{uuid}}";
    if (schema.format === "email") return "{{faker.internet.email}}";
    if (schema.format === "date-time") return "{{isoDate}}";
    return "string";
  }
  if (type === "integer" || type === "number") return 123;
  if (type === "boolean") return true;
  if (type === "array") {
    return [sampleFromSchema(schema.items as Record<string, unknown> | undefined)];
  }
  if (type === "object" || schema.properties) {
    const props = (schema.properties || {}) as Record<string, Record<string, unknown>>;
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(props)) {
      obj[k] = sampleFromSchema(v);
    }
    return obj;
  }
  return { ok: true };
}

function parseOpenApi(doc: Record<string, unknown>): ImportedEndpointDraft[] {
  const paths = doc.paths as Record<string, Record<string, Record<string, unknown>>>;
  const out: ImportedEndpointDraft[] = [];

  for (const [rawPath, methodsObj] of Object.entries(paths || {})) {
    if (!methodsObj || typeof methodsObj !== "object") continue;
    const normalizedPath = normalizePath(rawPath.replace(/\{([^}]+)\}/g, ":$1"));

    for (const [rawMethod, op] of Object.entries(methodsObj)) {
      const method = rawMethod.toUpperCase();
      if (!VALID_METHODS.has(method) || !op || typeof op !== "object") continue;

      const responses = (op.responses || {}) as Record<string, Record<string, unknown>>;
      const statusKey =
        Object.keys(responses).find((k) => k.startsWith("2")) ||
        Object.keys(responses)[0] ||
        "200";
      const statusCode = Number(statusKey) || 200;
      const respObj = responses[statusKey];

      let bodyObj: unknown = { ok: true };
      const content = respObj?.content as
        | Record<string, Record<string, unknown>>
        | undefined;
      const jsonMedia = content?.["application/json"];
      if (jsonMedia?.example !== undefined) {
        bodyObj = jsonMedia.example;
      } else if (jsonMedia?.schema) {
        bodyObj = sampleFromSchema(jsonMedia.schema as Record<string, unknown>);
      } else if (respObj?.schema) {
        bodyObj = sampleFromSchema(respObj.schema as Record<string, unknown>);
      }

      out.push({
        method,
        path: normalizedPath,
        statusCode,
        responseBody: JSON.stringify(bodyObj, null, 2),
      });
    }
  }

  return out;
}

function extractPostmanItems(
  items: unknown[],
  acc: ImportedEndpointDraft[]
): void {
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;

    if (Array.isArray(rec.item)) {
      extractPostmanItems(rec.item, acc);
      continue;
    }

    const req = rec.request as Record<string, unknown> | undefined;
    if (!req) continue;

    const method = String(req.method || "GET").toUpperCase();
    if (!VALID_METHODS.has(method)) continue;

    let rawPath = "/";
    if (typeof req.url === "string") {
      try {
        rawPath = new URL(req.url).pathname;
      } catch {
        rawPath = req.url;
      }
    } else if (req.url && typeof req.url === "object") {
      const urlObj = req.url as { path?: string[] | string };
      if (Array.isArray(urlObj.path)) {
        rawPath = `/${urlObj.path.join("/")}`;
      } else if (typeof urlObj.path === "string") {
        rawPath = urlObj.path;
      }
    }

    const responses = Array.isArray(rec.response)
      ? (rec.response as Record<string, unknown>[])
      : [];
    const firstResp = responses[0];
    const statusCode = Number(firstResp?.code) || 200;
    let responseBody = JSON.stringify(
      { ok: true, endpoint: rec.name || rawPath, requestId: "{{uuid}}" },
      null,
      2
    );
    if (typeof firstResp?.body === "string" && firstResp.body.trim()) {
      responseBody = firstResp.body;
    }

    acc.push({
      method,
      path: normalizePath(rawPath),
      statusCode,
      responseBody,
    });
  }
}

export function parseImportPayload(rawText: string): ImportParseResult {
  const parsed = JSON.parse(rawText);

  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;

    if (obj.paths && typeof obj.paths === "object") {
      return { format: "openapi", endpoints: parseOpenApi(obj) };
    }

    if (Array.isArray(obj.item) && obj.info) {
      const endpoints: ImportedEndpointDraft[] = [];
      extractPostmanItems(obj.item, endpoints);
      return { format: "postman", endpoints };
    }
  }

  return {
    format: "json",
    endpoints: [
      {
        method: "GET",
        path: "/imported",
        statusCode: 200,
        responseBody: JSON.stringify(parsed, null, 2),
      },
    ],
  };
}
