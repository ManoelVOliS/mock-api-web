import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { collections, endpoints, projects } from "@/db/schema";

export async function GET(
  request: Request,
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
      .where(eq(endpoints.projectId, projectId));

    const projectCollections = await db
      .select()
      .from(collections)
      .where(eq(collections.projectId, projectId));

    const url = new URL(request.url);
    const serverUrl = `${url.origin}/api/m/${project.id}`;

    const paths: Record<string, Record<string, unknown>> = {};

    for (const ep of projectEndpoints) {
      const openApiPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, "{$1}");
      const paramMatches = [...ep.path.matchAll(/:([a-zA-Z0-9_]+)/g)];
      const parameters = paramMatches.map((m) => ({
        name: m[1],
        in: "path",
        required: true,
        schema: { type: "string" },
      }));

      let example: unknown = ep.responseBody;
      try {
        example = JSON.parse(ep.responseBody);
      } catch {
        // keep raw string
      }

      if (!paths[openApiPath]) paths[openApiPath] = {};
      paths[openApiPath][ep.method.toLowerCase()] = {
        summary: `${ep.method} ${ep.path}`,
        ...(parameters.length > 0 ? { parameters } : {}),
        responses: {
          [String(ep.statusCode)]: {
            description: `Mock response (${ep.statusCode})`,
            content: {
              "application/json": {
                example,
              },
            },
          },
        },
      };
    }

    for (const col of projectCollections) {
      const base = `/${col.name}`;
      const item = `/${col.name}/{id}`;
      if (!paths[base]) paths[base] = {};
      if (!paths[item]) paths[item] = {};

      paths[base].get = paths[base].get || {
        summary: `List ${col.name} (Stateful CRUD)`,
        responses: { "200": { description: "OK" } },
      };
      paths[base].post = paths[base].post || {
        summary: `Create ${col.name} record (Stateful CRUD)`,
        responses: { "201": { description: "Created" } },
      };
      paths[item].get = paths[item].get || {
        summary: `Get ${col.name} by ID`,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" }, "404": { description: "Not Found" } },
      };
      paths[item].patch = paths[item].patch || {
        summary: `Update ${col.name} by ID`,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" } },
      };
      paths[item].delete = paths[item].delete || {
        summary: `Delete ${col.name} by ID`,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Deleted" } },
      };
    }

    const spec = {
      openapi: "3.0.3",
      info: {
        title: project.name,
        version: "1.0.0",
        description:
          project.description || "Gerado automaticamente pelo MockAPI Studio",
      },
      servers: [{ url: serverUrl }],
      paths,
    };

    return new NextResponse(JSON.stringify(spec, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${project.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}.openapi.json"`,
      },
    });
  } catch (error) {
    console.error("GET /api/projects/[projectId]/openapi error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar OpenAPI" },
      { status: 500 }
    );
  }
}
