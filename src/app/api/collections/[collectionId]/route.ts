import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { collections } from "@/db/schema";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ collectionId: string }> }
) {
  try {
    await ensureDb();
    const { collectionId } = await context.params;
    await db.delete(collections).where(eq(collections.id, collectionId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/collections/[collectionId] error:", error);
    return NextResponse.json({ error: "Erro ao excluir coleção" }, { status: 500 });
  }
}
