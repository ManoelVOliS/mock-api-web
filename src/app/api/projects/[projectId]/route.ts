import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { endpoints, projects, requestLogs } from "@/db/schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;

    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
    }

    const projectEndpoints = await db
      .select()
      .from(endpoints)
      .where(eq(endpoints.projectId, projectId))
      .orderBy(desc(endpoints.createdAt));

    const logs = await db
      .select()
      .from(requestLogs)
      .where(eq(requestLogs.projectId, projectId))
      .orderBy(desc(requestLogs.createdAt))
      .limit(30);

    return NextResponse.json({ project, endpoints: projectEndpoints, logs });
  } catch (error) {
    console.error("GET /api/projects/[projectId] error:", error);
    return NextResponse.json({ error: "Erro ao carregar projeto" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    const body = await request.json();

    const name = body?.name !== undefined ? String(body.name).trim() : undefined;
    const description =
      body?.description !== undefined ? String(body.description).trim() : undefined;
    const proxyTargetUrl =
      body?.proxyTargetUrl !== undefined
        ? String(body.proxyTargetUrl).trim().replace(/\/+$/, "")
        : undefined;
    const networkProfile =
      body?.networkProfile !== undefined &&
      ["normal", "slow", "chaos", "offline"].includes(String(body.networkProfile))
        ? String(body.networkProfile)
        : undefined;

    if (name !== undefined && !name) {
      return NextResponse.json({ error: "Nome inválido" }, { status: 400 });
    }

    const updates: Partial<typeof projects.$inferInsert> = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (proxyTargetUrl !== undefined) updates.proxyTargetUrl = proxyTargetUrl;
    if (networkProfile !== undefined) updates.networkProfile = networkProfile;

    await db.update(projects).set(updates).where(eq(projects.id, projectId));

    const [updated] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (!updated) {
      return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ project: updated });
  } catch (error) {
    console.error("PATCH /api/projects/[projectId] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar projeto" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;
    await db.delete(projects).where(eq(projects.id, projectId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/[projectId] error:", error);
    return NextResponse.json({ error: "Erro ao deletar projeto" }, { status: 500 });
  }
}
