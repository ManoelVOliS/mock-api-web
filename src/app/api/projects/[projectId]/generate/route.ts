import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { endpoints } from "@/db/schema";
import { generateFromDsl, RESOURCE_PRESETS } from "@/lib/resource-generator";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    const body = await request.json();

    const presetKey = typeof body?.preset === "string" ? body.preset : "";
    const dsl = typeof body?.dsl === "string" ? body.dsl : "";

    const drafts = presetKey && RESOURCE_PRESETS[presetKey]
      ? RESOURCE_PRESETS[presetKey].endpoints()
      : generateFromDsl(dsl);

    if (drafts.length === 0) {
      return NextResponse.json(
        { error: "Informe um preset válido ou DSL no formato recurso: campo1, campo2" },
        { status: 400 }
      );
    }

    const now = new Date();
    const created = drafts.map((d) => ({
      id: nanoid(10),
      projectId,
      method: d.method,
      path: d.path,
      statusCode: d.statusCode,
      delayMs: 0,
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      responseBody: d.responseBody,
      rulesJson: "[]",
      enabled: true,
      createdAt: now,
      updatedAt: now,
    }));

    await db.insert(endpoints).values(created);

    return NextResponse.json(
      { count: created.length, endpoints: created },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/projects/[projectId]/generate error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar recursos" },
      { status: 500 }
    );
  }
}
