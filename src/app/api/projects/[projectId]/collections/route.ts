import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { faker } from "@faker-js/faker";
import { nanoid } from "nanoid";
import { db, ensureDb } from "@/db";
import { collectionRecords, collections } from "@/db/schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await ensureDb();
    const { projectId } = await context.params;

    const cols = await db
      .select()
      .from(collections)
      .where(eq(collections.projectId, projectId))
      .orderBy(desc(collections.createdAt));

    const enriched = await Promise.all(
      cols.map(async (col) => {
        const records = await db
          .select()
          .from(collectionRecords)
          .where(eq(collectionRecords.collectionId, col.id))
          .orderBy(desc(collectionRecords.createdAt))
          .limit(50);

        return {
          ...col,
          records: records.map((r) => ({
            id: r.id,
            data: JSON.parse(r.dataJson || "{}"),
            createdAt: r.createdAt,
          })),
        };
      })
    );

    return NextResponse.json({ collections: enriched });
  } catch (error) {
    console.error("GET /api/projects/[projectId]/collections error:", error);
    return NextResponse.json({ error: "Erro ao listar coleções" }, { status: 500 });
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

    const rawName = String(body?.name || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");

    if (!rawName) {
      return NextResponse.json(
        { error: "Nome da coleção inválido (use letras, números, - ou _)" },
        { status: 400 }
      );
    }

    const now = new Date();
    const colId = nanoid(8);
    const newCol = {
      id: colId,
      projectId,
      name: rawName,
      createdAt: now,
    };

    await db.insert(collections).values(newCol);

    const seedRecords = Array.from({ length: 3 }).map(() => {
      const recId = nanoid(8);
      const data = {
        name: faker.person.fullName(),
        email: faker.internet.email(),
        status: "active",
      };
      return {
        id: recId,
        collectionId: colId,
        dataJson: JSON.stringify(data),
        createdAt: now,
        updatedAt: now,
      };
    });

    await db.insert(collectionRecords).values(seedRecords);

    return NextResponse.json(
      {
        collection: {
          ...newCol,
          records: seedRecords.map((r) => ({
            id: r.id,
            data: JSON.parse(r.dataJson),
            createdAt: r.createdAt,
          })),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/projects/[projectId]/collections error:", error);
    return NextResponse.json({ error: "Erro ao criar coleção" }, { status: 500 });
  }
}
