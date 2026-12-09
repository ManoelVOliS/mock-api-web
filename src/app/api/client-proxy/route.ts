import { NextResponse } from "next/server";

function isBlockedHost(urlString: string): boolean {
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

export async function POST(request: Request) {
  const start = Date.now();
  try {
    const payload = await request.json();
    const url = String(payload?.url || "").trim();
    const method = String(payload?.method || "GET").toUpperCase();
    const headers = (payload?.headers || {}) as Record<string, string>;
    const body = typeof payload?.body === "string" ? payload.body : undefined;

    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: "URL inválida" }, { status: 400 });
    }

    if (isBlockedHost(url)) {
      return NextResponse.json(
        { error: "Hosts locais/privados são bloqueados por segurança." },
        { status: 403 }
      );
    }

    const upstream = await fetch(url, {
      method,
      headers,
      body: method !== "GET" && method !== "HEAD" && method !== "DELETE" ? body : undefined,
    });

    const raw = await upstream.text();
    const durationMs = Date.now() - start;
    const bytes = new TextEncoder().encode(raw).length;

    const resHeaders: Record<string, string> = {};
    upstream.headers.forEach((v, k) => {
      resHeaders[k] = v;
    });

    return NextResponse.json({
      status: upstream.status,
      durationMs,
      bytes,
      body: raw,
      headers: resHeaders,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 0,
        durationMs: Date.now() - start,
        bytes: 0,
        body: err instanceof Error ? err.message : "Erro ao chamar API externa",
        headers: {},
      },
      { status: 502 }
    );
  }
}
