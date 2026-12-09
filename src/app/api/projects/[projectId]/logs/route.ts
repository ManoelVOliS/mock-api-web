import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { requestLogs } from "@/db/schema";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    await db.delete(requestLogs).where(eq(requestLogs.projectId, projectId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/[projectId]/logs error:", error);
    return NextResponse.json({ error: "Erro ao limpar logs" }, { status: 500 });
  }
}
