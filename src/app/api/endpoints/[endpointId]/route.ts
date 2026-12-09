import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { endpoints } from "@/db/schema";
import { normalizePath } from "@/lib/path-matcher";

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ endpointId: string }> }
) {
  try {
    await ensureDb();
    const { endpointId } = await context.params;
    const body = await request.json();

    const updates: Partial<typeof endpoints.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body?.method !== undefined) {
      const m = String(body.method).toUpperCase();
      if (!ALLOWED_METHODS.has(m)) {
        return NextResponse.json({ error: "Método HTTP inválido" }, { status: 400 });
      }
      updates.method = m;
    }
    if (body?.path !== undefined) {
      updates.path = normalizePath(String(body.path));
    }
    if (body?.statusCode !== undefined) {
      updates.statusCode = Math.min(599, Math.max(100, Number(body.statusCode) || 200));
    }
    if (body?.delayMs !== undefined) {
      updates.delayMs = Math.min(10000, Math.max(0, Number(body.delayMs) || 0));
    }
    if (body?.errorRate !== undefined) {
      updates.errorRate = Math.min(100, Math.max(0, Number(body.errorRate) || 0));
    }
    if (body?.headersJson !== undefined) {
      updates.headersJson = String(body.headersJson);
    }
    if (body?.responseBody !== undefined) {
      updates.responseBody = String(body.responseBody);
    }
    if (body?.rulesJson !== undefined) {
      updates.rulesJson = String(body.rulesJson);
    }
    if (body?.requiredFields !== undefined) {
      updates.requiredFields = String(body.requiredFields).trim();
    }
    if (body?.webhookUrl !== undefined) {
      updates.webhookUrl = String(body.webhookUrl).trim();
    }
    if (body?.webhookDelayMs !== undefined) {
      updates.webhookDelayMs = Math.min(
        10000,
        Math.max(0, Number(body.webhookDelayMs) || 0)
      );
    }
    if (body?.webhookBody !== undefined) {
      updates.webhookBody = String(body.webhookBody);
    }
    if (body?.enabled !== undefined) {
      updates.enabled = Boolean(body.enabled);
    }

    await db.update(endpoints).set(updates).where(eq(endpoints.id, endpointId));

    const [updated] = await db
      .select()
      .from(endpoints)
      .where(eq(endpoints.id, endpointId))
      .limit(1);

    if (!updated) {
      return NextResponse.json({ error: "Endpoint não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ endpoint: updated });
  } catch (error) {
    console.error("PATCH /api/endpoints/[endpointId] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar endpoint" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ endpointId: string }> }
) {
  try {
    await ensureDb();
    const { endpointId } = await context.params;
    await db.delete(endpoints).where(eq(endpoints.id, endpointId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/endpoints/[endpointId] error:", error);
    return NextResponse.json({ error: "Erro ao deletar endpoint" }, { status: 500 });
  }
}
