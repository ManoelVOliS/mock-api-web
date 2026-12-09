import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const client = createClient({
  url: process.env.DATABASE_URL || "file:local.db",
  authToken: process.env.DATABASE_AUTH_TOKEN,
});

export const db = drizzle(client, { schema });

let initialized = false;

export async function ensureDb() {
  if (initialized) return;

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      proxy_target_url TEXT NOT NULL DEFAULT '',
      network_profile TEXT NOT NULL DEFAULT 'normal',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS endpoints (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      method TEXT NOT NULL DEFAULT 'GET',
      path TEXT NOT NULL,
      status_code INTEGER NOT NULL DEFAULT 200,
      delay_ms INTEGER NOT NULL DEFAULT 0,
      error_rate INTEGER NOT NULL DEFAULT 0,
      headers_json TEXT NOT NULL DEFAULT '{"Content-Type": "application/json"}',
      response_body TEXT NOT NULL DEFAULT '{}',
      rules_json TEXT NOT NULL DEFAULT '[]',
      required_fields TEXT NOT NULL DEFAULT '',
      webhook_url TEXT NOT NULL DEFAULT '',
      webhook_delay_ms INTEGER NOT NULL DEFAULT 1500,
      webhook_body TEXT NOT NULL DEFAULT '{"event":"completed","id":"{{uuid}}","timestamp":"{{isoDate}}"}',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS request_logs (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      endpoint_id TEXT REFERENCES endpoints(id) ON DELETE SET NULL,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      request_headers_json TEXT NOT NULL DEFAULT '{}',
      request_body TEXT,
      query_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_records (
      id TEXT PRIMARY KEY NOT NULL,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      data_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  try {
    await client.execute(
      `ALTER TABLE endpoints ADD COLUMN rules_json TEXT NOT NULL DEFAULT '[]'`
    );
  } catch {
    // Column already exists
  }

  try {
    await client.execute(
      `ALTER TABLE projects ADD COLUMN proxy_target_url TEXT NOT NULL DEFAULT ''`
    );
  } catch {
    // Column already exists
  }

  try {
    await client.execute(
      `ALTER TABLE endpoints ADD COLUMN error_rate INTEGER NOT NULL DEFAULT 0`
    );
  } catch {
    // Column already exists
  }

  try {
    await client.execute(
      `ALTER TABLE endpoints ADD COLUMN required_fields TEXT NOT NULL DEFAULT ''`
    );
  } catch {
    // Column already exists
  }

  try {
    await client.execute(
      `ALTER TABLE projects ADD COLUMN network_profile TEXT NOT NULL DEFAULT 'normal'`
    );
  } catch {
    // Column already exists
  }

  for (const sql of [
    `ALTER TABLE endpoints ADD COLUMN webhook_url TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE endpoints ADD COLUMN webhook_delay_ms INTEGER NOT NULL DEFAULT 1500`,
    `ALTER TABLE endpoints ADD COLUMN webhook_body TEXT NOT NULL DEFAULT '{"event":"completed","id":"{{uuid}}","timestamp":"{{isoDate}}"}'`,
  ]) {
    try {
      await client.execute(sql);
    } catch {
      // Column already exists
    }
  }

  initialized = true;
}
