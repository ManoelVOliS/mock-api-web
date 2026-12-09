import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { endpoints } from "@/db/schema";
import { parseImportPayload } from "@/lib/importer";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    const body = await request.json();
    const raw = String(body?.raw || "").trim();

    if (!raw) {
      return NextResponse.json(
        { error: "Cole um JSON, OpenAPI ou coleção Postman para importar." },
        { status: 400 }
      );
    }

    let result;
    try {
      result = parseImportPayload(raw);
    } catch {
      return NextResponse.json(
        { error: "JSON inválido. Verifique a sintaxe antes de importar." },
        { status: 400 }
      );
    }

    if (result.endpoints.length === 0) {
      return NextResponse.json(
        { error: "Nenhum endpoint válido foi encontrado no conteúdo informado." },
        { status: 400 }
      );
    }

    const now = new Date();
    const created = result.endpoints.slice(0, 50).map((draft) => ({
      id: nanoid(10),
      projectId,
      method: draft.method,
      path: draft.path,
      statusCode: draft.statusCode,
      delayMs: 0,
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      responseBody: draft.responseBody,
      rulesJson: "[]",
      enabled: true,
      createdAt: now,
      updatedAt: now,
    }));

    await db.insert(endpoints).values(created);

    return NextResponse.json(
      {
        format: result.format,
        count: created.length,
        endpoints: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/projects/[projectId]/import error:", error);
    return NextResponse.json(
      { error: "Erro ao importar endpoints" },
      { status: 500 }
    );
  }
}
