import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { endpoints } from "@/db/schema";
import { normalizePath } from "@/lib/path-matcher";

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    const rows = await db
      .select()
      .from(endpoints)
      .where(eq(endpoints.projectId, projectId))
      .orderBy(desc(endpoints.createdAt));

    return NextResponse.json({ endpoints: rows });
  } catch (error) {
    console.error("GET /api/projects/[projectId]/endpoints error:", error);
    return NextResponse.json({ error: "Erro ao listar endpoints" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    const body = await request.json();

    const method = String(body?.method || "GET").toUpperCase();
    if (!ALLOWED_METHODS.has(method)) {
      return NextResponse.json({ error: "Método HTTP inválido" }, { status: 400 });
    }

    const path = normalizePath(String(body?.path || "/"));
    const statusCode = Math.min(599, Math.max(100, Number(body?.statusCode) || 200));
    const delayMs = Math.min(10000, Math.max(0, Number(body?.delayMs) || 0));
    const errorRate = Math.min(100, Math.max(0, Number(body?.errorRate) || 0));
    const headersJson =
      typeof body?.headersJson === "string"
        ? body.headersJson
        : JSON.stringify({ "Content-Type": "application/json" }, null, 2);
    const responseBody =
      typeof body?.responseBody === "string"
        ? body.responseBody
        : JSON.stringify({ ok: true, message: "Hello from Mock API!" }, null, 2);
    const rulesJson =
      typeof body?.rulesJson === "string" ? body.rulesJson : "[]";
    const requiredFields =
      typeof body?.requiredFields === "string" ? body.requiredFields.trim() : "";
    const webhookUrl =
      typeof body?.webhookUrl === "string" ? body.webhookUrl.trim() : "";
    const webhookDelayMs = Math.min(
      10000,
      Math.max(0, Number(body?.webhookDelayMs) || 1500)
    );
    const webhookBody =
      typeof body?.webhookBody === "string"
        ? body.webhookBody
        : JSON.stringify(
            { event: "completed", id: "{{uuid}}", timestamp: "{{isoDate}}" },
            null,
            2
          );
    const enabled = body?.enabled !== false;

    const now = new Date();
    const newEndpoint = {
      id: nanoid(10),
      projectId,
      method,
      path,
      statusCode,
      delayMs,
      errorRate,
      headersJson,
      responseBody,
      rulesJson,
      requiredFields,
      webhookUrl,
      webhookDelayMs,
      webhookBody,
      enabled,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(endpoints).values(newEndpoint);
    return NextResponse.json({ endpoint: newEndpoint }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[projectId]/endpoints error:", error);
    return NextResponse.json({ error: "Erro ao criar endpoint" }, { status: 500 });
  }
}
