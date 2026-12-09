import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { endpoints, projects } from "@/db/schema";

async function seedDemoProjectIfEmpty() {
  const existing = await db.select({ id: projects.id }).from(projects).limit(1);
  if (existing.length > 0) return;

  const now = new Date();
  const projectId = nanoid(8);

  await db.insert(projects).values({
    id: projectId,
    name: "Demo Store API",
    description: "Projeto de exemplo com endpoints prontos para testar",
    createdAt: now,
  });

  await db.insert(endpoints).values([
    {
      id: nanoid(10),
      projectId,
      method: "GET",
      path: "/products",
      statusCode: 200,
      delayMs: 120,
      headersJson: JSON.stringify(
        { "Content-Type": "application/json", "X-Mock-Source": "mock-api-web" },
        null,
        2
      ),
      responseBody: JSON.stringify(
        {
          requestId: "{{uuid}}",
          generatedAt: "{{isoDate}}",
          data: [
            { id: 1, name: "Teclado Mecânico RGB", price: 349.9, inStock: true },
            { id: 2, name: "Mouse Wireless Pro", price: 229.0, inStock: true },
            { id: 3, name: "Monitor 27\" 4K", price: 1899.0, inStock: false },
          ],
        },
        null,
        2
      ),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: nanoid(10),
      projectId,
      method: "GET",
      path: "/products/:id",
      statusCode: 200,
      delayMs: 0,
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      responseBody: JSON.stringify(
        {
          id: "{{param.id}}",
          name: "Produto #{{param.id}}",
          price: 199.9,
          requestId: "{{uuid}}",
        },
        null,
        2
      ),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: nanoid(10),
      projectId,
      method: "POST",
      path: "/products",
      statusCode: 201,
      delayMs: 250,
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      responseBody: JSON.stringify(
        {
          id: "{{uuid}}",
          status: "created",
          createdAt: "{{isoDate}}",
        },
        null,
        2
      ),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
  ]);
}

export async function GET() {
  try {
    await ensureDb();
    await seedDemoProjectIfEmpty();

    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        description: projects.description,
        proxyTargetUrl: projects.proxyTargetUrl,
        networkProfile: projects.networkProfile,
        createdAt: projects.createdAt,
        endpointCount: sql<number>`count(${endpoints.id})`.as("endpoint_count"),
      })
      .from(projects)
      .leftJoin(endpoints, eq(projects.id, endpoints.projectId))
      .groupBy(projects.id)
      .orderBy(desc(projects.createdAt));

    return NextResponse.json({ projects: rows });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json(
      { error: "Erro ao listar projetos" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureDb();
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const description = String(body?.description || "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "Nome do projeto é obrigatório" },
        { status: 400 }
      );
    }

    const newProject = {
      id: nanoid(8),
      name,
      description,
      createdAt: new Date(),
    };

    await db.insert(projects).values(newProject);
    return NextResponse.json({ project: { ...newProject, endpointCount: 0 } }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json(
      { error: "Erro ao criar projeto" },
      { status: 500 }
    );
  }
}
