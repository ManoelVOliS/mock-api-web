import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  proxyTargetUrl: text("proxy_target_url").notNull().default(""),
  networkProfile: text("network_profile").notNull().default("normal"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const endpoints = sqliteTable("endpoints", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  method: text("method").notNull().default("GET"),
  path: text("path").notNull(),
  statusCode: integer("status_code").notNull().default(200),
  delayMs: integer("delay_ms").notNull().default(0),
  errorRate: integer("error_rate").notNull().default(0),
  headersJson: text("headers_json")
    .notNull()
    .default('{"Content-Type": "application/json"}'),
  responseBody: text("response_body").notNull().default("{}"),
  rulesJson: text("rules_json").notNull().default("[]"),
  requiredFields: text("required_fields").notNull().default(""),
  webhookUrl: text("webhook_url").notNull().default(""),
  webhookDelayMs: integer("webhook_delay_ms").notNull().default(1500),
  webhookBody: text("webhook_body")
    .notNull()
    .default('{"event":"completed","id":"{{uuid}}","timestamp":"{{isoDate}}"}'),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const requestLogs = sqliteTable("request_logs", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  endpointId: text("endpoint_id").references(() => endpoints.id, {
    onDelete: "set null",
  }),
  method: text("method").notNull(),
  path: text("path").notNull(),
  statusCode: integer("status_code").notNull(),
  durationMs: integer("duration_ms").notNull(),
  requestHeadersJson: text("request_headers_json").notNull().default("{}"),
  requestBody: text("request_body"),
  queryJson: text("query_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const collections = sqliteTable("collections", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const collectionRecords = sqliteTable("collection_records", {
  id: text("id").primaryKey(),
  collectionId: text("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  dataJson: text("data_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export type Project = typeof projects.$inferSelect;
export type Endpoint = typeof endpoints.$inferSelect;
export type RequestLog = typeof requestLogs.$inferSelect;
export type Collection = typeof collections.$inferSelect;
export type CollectionRecord = typeof collectionRecords.$inferSelect;
