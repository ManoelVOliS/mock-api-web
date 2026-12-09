import { and, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { collectionRecords, collections } from "@/db/schema";

export interface StatefulResult {
  handled: boolean;
  statusCode: number;
  body: unknown;
}

export async function tryHandleStatefulRequest(opts: {
  projectId: string;
  method: string;
  slug: string[];
  reqBodyText: string | null;
  query: Record<string, string>;
}): Promise<StatefulResult> {
  const { projectId, method, slug, reqBodyText, query } = opts;
  if (slug.length === 0 || slug.length > 2) {
    return { handled: false, statusCode: 404, body: null };
  }

  const collectionName = slug[0].toLowerCase();
  const recordId = slug[1];

  const [col] = await db
    .select()
    .from(collections)
    .where(
      and(eq(collections.projectId, projectId), eq(collections.name, collectionName))
    )
    .limit(1);

  if (!col) {
    return { handled: false, statusCode: 404, body: null };
  }

  // GET /<collection>
  if (method === "GET" && !recordId) {
    const rows = await db
      .select()
      .from(collectionRecords)
      .where(eq(collectionRecords.collectionId, col.id))
      .orderBy(desc(collectionRecords.createdAt));

    let items = rows.map((r) => {
      try {
        return { id: r.id, ...JSON.parse(r.dataJson), createdAt: r.createdAt };
      } catch {
        return { id: r.id, raw: r.dataJson, createdAt: r.createdAt };
      }
    });

    if (query.search) {
      const q = query.search.toLowerCase();
      items = items.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
    }

    const limit = query.limit ? Math.max(1, Number(query.limit) || items.length) : items.length;
    return {
      handled: true,
      statusCode: 200,
      body: { data: items.slice(0, limit), total: items.length },
    };
  }

  // GET /<collection>/:id
  if (method === "GET" && recordId) {
    const [row] = await db
      .select()
      .from(collectionRecords)
      .where(
        and(
          eq(collectionRecords.collectionId, col.id),
          eq(collectionRecords.id, recordId)
        )
      )
      .limit(1);

    if (!row) {
      return {
        handled: true,
        statusCode: 404,
        body: { error: "Registro não encontrado", id: recordId },
      };
    }

    return {
      handled: true,
      statusCode: 200,
      body: { id: row.id, ...JSON.parse(row.dataJson), createdAt: row.createdAt },
    };
  }

  // POST /<collection>
  if (method === "POST" && !recordId) {
    let payload: Record<string, unknown> = {};
    if (reqBodyText) {
      try {
        const parsed = JSON.parse(reqBodyText);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          payload = parsed;
        }
      } catch {
        return {
          handled: true,
          statusCode: 400,
          body: { error: "Body JSON inválido" },
        };
      }
    }

    const now = new Date();
    const id = nanoid(8);
    await db.insert(collectionRecords).values({
      id,
      collectionId: col.id,
      dataJson: JSON.stringify(payload),
      createdAt: now,
      updatedAt: now,
    });

    return {
      handled: true,
      statusCode: 201,
      body: { id, ...payload, createdAt: now.toISOString() },
    };
  }

  // PUT or PATCH /<collection>/:id
  if ((method === "PUT" || method === "PATCH") && recordId) {
    const [existing] = await db
      .select()
      .from(collectionRecords)
      .where(
        and(
          eq(collectionRecords.collectionId, col.id),
          eq(collectionRecords.id, recordId)
        )
      )
      .limit(1);

    if (!existing) {
      return {
        handled: true,
        statusCode: 404,
        body: { error: "Registro não encontrado", id: recordId },
      };
    }

    let incoming: Record<string, unknown> = {};
    if (reqBodyText) {
      try {
        incoming = JSON.parse(reqBodyText);
      } catch {
        return {
          handled: true,
          statusCode: 400,
          body: { error: "Body JSON inválido" },
        };
      }
    }

    const prevData = JSON.parse(existing.dataJson || "{}");
    const nextData = method === "PATCH" ? { ...prevData, ...incoming } : incoming;
    const now = new Date();

    await db
      .update(collectionRecords)
      .set({ dataJson: JSON.stringify(nextData), updatedAt: now })
      .where(eq(collectionRecords.id, recordId));

    return {
      handled: true,
      statusCode: 200,
      body: { id: recordId, ...nextData, updatedAt: now.toISOString() },
    };
  }

  // DELETE /<collection>/:id
  if (method === "DELETE" && recordId) {
    await db
      .delete(collectionRecords)
      .where(
        and(
          eq(collectionRecords.collectionId, col.id),
          eq(collectionRecords.id, recordId)
        )
      );

    return {
      handled: true,
      statusCode: 200,
      body: { deleted: true, id: recordId },
    };
  }

  return { handled: false, statusCode: 404, body: null };
}
