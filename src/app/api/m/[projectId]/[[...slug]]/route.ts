import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { endpoints, projects, requestLogs } from "@/db/schema";
import { matchPath, normalizePath } from "@/lib/path-matcher";
import { evaluateRules, parseRules, renderDynamicResponse } from "@/lib/mock-engine";
import { tryHandleStatefulRequest } from "@/lib/stateful-crud";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

function isBlockedProxyHost(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function handleMockRequest(
  request: NextRequest,
  context: { params: Promise<{ projectId: string; slug?: string[] }> }
) {
  const start = Date.now();
  await ensureDb();

  const { projectId, slug } = await context.params;
  const method = request.method.toUpperCase();
  const actualPath = normalizePath(slug && slug.length > 0 ? `/${slug.join("/")}` : "/");

  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);

  if (!project) {
    return NextResponse.json(
      { error: "Projeto mock não encontrado", projectId },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const candidates = await db
    .select()
    .from(endpoints)
    .where(
      and(
        eq(endpoints.projectId, projectId),
        eq(endpoints.method, method),
        eq(endpoints.enabled, true)
      )
    );

  let matchedEndpoint: (typeof candidates)[number] | null = null;
  let matchedParams: Record<string, string> = {};

  for (const ep of candidates) {
    const res = matchPath(ep.path, actualPath);
    if (res.matched) {
      if (res.exact) {
        matchedEndpoint = ep;
        matchedParams = res.params;
        break;
      }
      if (!matchedEndpoint) {
        matchedEndpoint = ep;
        matchedParams = res.params;
      }
    }
  }

  const queryObj: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    queryObj[key] = value;
  });

  const reqHeadersObj: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    reqHeadersObj[key] = value;
  });

  let reqBodyText: string | null = null;
  if (method !== "GET" && method !== "HEAD") {
    try {
      const text = await request.text();
      reqBodyText = text || null;
    } catch {
      reqBodyText = null;
    }
  }

  if (!matchedEndpoint) {
    const stateful = await tryHandleStatefulRequest({
      projectId,
      method,
      slug: slug || [],
      reqBodyText,
      query: queryObj,
    });

    if (stateful.handled) {
      const durationMs = Date.now() - start;
      await db.insert(requestLogs).values({
        id: nanoid(10),
        projectId,
        endpointId: null,
        method,
        path: actualPath,
        statusCode: stateful.statusCode,
        durationMs,
        requestHeadersJson: JSON.stringify(reqHeadersObj),
        requestBody: reqBodyText,
        queryJson: JSON.stringify(queryObj),
        createdAt: new Date(),
      });

      return NextResponse.json(stateful.body, {
        status: stateful.statusCode,
        headers: { ...CORS_HEADERS, "X-Mock-Mode": "stateful-crud" },
      });
    }

    // Proxy Mode / Passthrough fallback
    if (
      project.proxyTargetUrl &&
      /^https?:\/\//i.test(project.proxyTargetUrl)
    ) {
      if (isBlockedProxyHost(project.proxyTargetUrl)) {
        return NextResponse.json(
          {
            error: "Destino de proxy bloqueado por segurança (hosts locais/privados não são permitidos).",
          },
          { status: 403, headers: CORS_HEADERS }
        );
      }

      try {
        const search = request.nextUrl.search || "";
        const targetUrl = `${project.proxyTargetUrl.replace(/\/+$/, "")}${actualPath}${search}`;
        const forwardHeaders = new Headers();
        const skipHeaders = new Set([
          "host",
          "connection",
          "content-length",
          "accept-encoding",
        ]);
        request.headers.forEach((v, k) => {
          if (!skipHeaders.has(k.toLowerCase())) {
            forwardHeaders.set(k, v);
          }
        });

        const upstream = await fetch(targetUrl, {
          method,
          headers: forwardHeaders,
          body:
            method !== "GET" && method !== "HEAD" && reqBodyText
              ? reqBodyText
              : undefined,
        });

        const upstreamText = await upstream.text();
        const durationMs = Date.now() - start;

        await db.insert(requestLogs).values({
          id: nanoid(10),
          projectId,
          endpointId: null,
          method,
          path: actualPath,
          statusCode: upstream.status,
          durationMs,
          requestHeadersJson: JSON.stringify(reqHeadersObj),
          requestBody: reqBodyText,
          queryJson: JSON.stringify(queryObj),
          createdAt: new Date(),
        });

        const proxyHeaders = new Headers(CORS_HEADERS);
        const contentType = upstream.headers.get("content-type");
        if (contentType) proxyHeaders.set("Content-Type", contentType);
        proxyHeaders.set("X-Mock-Mode", "proxy");
        proxyHeaders.set("X-Mock-Proxy-Target", targetUrl);

        return new NextResponse(upstreamText, {
          status: upstream.status,
          headers: proxyHeaders,
        });
      } catch (proxyError) {
        const durationMs = Date.now() - start;
        await db.insert(requestLogs).values({
          id: nanoid(10),
          projectId,
          endpointId: null,
          method,
          path: actualPath,
          statusCode: 502,
          durationMs,
          requestHeadersJson: JSON.stringify(reqHeadersObj),
          requestBody: reqBodyText,
          queryJson: JSON.stringify(queryObj),
          createdAt: new Date(),
        });

        return NextResponse.json(
          {
            error: "Falha ao encaminhar requisição para o servidor de proxy",
            target: project.proxyTargetUrl,
            details:
              proxyError instanceof Error ? proxyError.message : "Erro de rede",
          },
          { status: 502, headers: CORS_HEADERS }
        );
      }
    }

    const durationMs = Date.now() - start;
    await db.insert(requestLogs).values({
      id: nanoid(10),
      projectId,
      endpointId: null,
      method,
      path: actualPath,
      statusCode: 404,
      durationMs,
      requestHeadersJson: JSON.stringify(reqHeadersObj),
      requestBody: reqBodyText,
      queryJson: JSON.stringify(queryObj),
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        error: "Mock endpoint não encontrado",
        method,
        path: actualPath,
        hint: "Verifique o método HTTP e o path configurados no seu projeto.",
      },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  if (matchedEndpoint.delayMs > 0) {
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(matchedEndpoint.delayMs, 10000))
    );
  }

  // Chaos / Flaky Mode: randomly fail with 503 based on errorRate (0-100%)
  if (matchedEndpoint.errorRate > 0 && Math.random() * 100 < matchedEndpoint.errorRate) {
    const durationMs = Date.now() - start;
    await db.insert(requestLogs).values({
      id: nanoid(10),
      projectId,
      endpointId: matchedEndpoint.id,
      method,
      path: actualPath,
      statusCode: 503,
      durationMs,
      requestHeadersJson: JSON.stringify(reqHeadersObj),
      requestBody: reqBodyText,
      queryJson: JSON.stringify(queryObj),
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        error: "Chaos Mode: falha simulada",
        errorRate: matchedEndpoint.errorRate,
        endpointId: matchedEndpoint.id,
      },
      {
        status: 503,
        headers: { ...CORS_HEADERS, "X-Mock-Chaos": "true" },
      }
    );
  }

  const responseHeaders = new Headers(CORS_HEADERS);
  responseHeaders.set("Content-Type", "application/json; charset=utf-8");
  responseHeaders.set("X-Mock-Endpoint-Id", matchedEndpoint.id);

  try {
    const parsedHeaders = JSON.parse(matchedEndpoint.headersJson || "{}");
    if (parsedHeaders && typeof parsedHeaders === "object") {
      for (const [k, v] of Object.entries(parsedHeaders)) {
        if (k && v !== undefined && v !== null) {
          responseHeaders.set(k, String(v));
        }
      }
    }
  } catch {
    // Ignore malformed custom headers JSON
  }

  const rules = parseRules(matchedEndpoint.rulesJson);
  const matchedRule = evaluateRules(rules, {
    headers: reqHeadersObj,
    query: queryObj,
    params: matchedParams,
  });

  const finalStatusCode = matchedRule
    ? matchedRule.statusCode
    : matchedEndpoint.statusCode;
  const finalBodyTemplate = matchedRule
    ? matchedRule.responseBody
    : matchedEndpoint.responseBody;

  if (matchedRule) {
    responseHeaders.set("X-Mock-Rule-Id", matchedRule.id);
  }

  const renderedBody = renderDynamicResponse(
    finalBodyTemplate,
    matchedParams,
    queryObj,
    reqHeadersObj
  );

  const durationMs = Date.now() - start;
  await db.insert(requestLogs).values({
    id: nanoid(10),
    projectId,
    endpointId: matchedEndpoint.id,
    method,
    path: actualPath,
    statusCode: finalStatusCode,
    durationMs,
    requestHeadersJson: JSON.stringify(reqHeadersObj),
    requestBody: reqBodyText,
    queryJson: JSON.stringify(queryObj),
    createdAt: new Date(),
  });

  if (finalStatusCode === 204 || finalStatusCode === 304) {
    return new NextResponse(null, {
      status: finalStatusCode,
      headers: responseHeaders,
    });
  }

  return new NextResponse(renderedBody, {
    status: finalStatusCode,
    headers: responseHeaders,
  });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export const GET = handleMockRequest;
export const POST = handleMockRequest;
export const PUT = handleMockRequest;
export const PATCH = handleMockRequest;
export const DELETE = handleMockRequest;
