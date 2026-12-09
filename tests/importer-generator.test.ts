import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseImportPayload } from "../src/lib/importer.ts";
import { generateFromDsl, RESOURCE_PRESETS } from "../src/lib/resource-generator.ts";

describe("importer: OpenAPI, Postman & JSON", () => {
  it("detects and parses OpenAPI 3.x specs", () => {
    const spec = JSON.stringify({
      openapi: "3.0.0",
      paths: {
        "/orders/{id}": {
          get: {
            responses: {
              "200": {
                content: {
                  "application/json": {
                    example: { id: 1, total: 99.5 },
                  },
                },
              },
            },
          },
        },
      },
    });

    const res = parseImportPayload(spec);
    assert.equal(res.format, "openapi");
    assert.equal(res.endpoints.length, 1);
    assert.equal(res.endpoints[0].path, "/orders/:id");
    assert.equal(res.endpoints[0].method, "GET");
    assert.deepEqual(JSON.parse(res.endpoints[0].responseBody), { id: 1, total: 99.5 });
  });

  it("detects and parses Postman v2.1 collections", () => {
    const col = JSON.stringify({
      info: { name: "Test" },
      item: [
        {
          name: "List Users",
          request: { method: "GET", url: "https://api.example.com/v1/users" },
          response: [{ code: 200, body: '{"users":[]}' }],
        },
      ],
    });

    const res = parseImportPayload(col);
    assert.equal(res.format, "postman");
    assert.equal(res.endpoints.length, 1);
    assert.equal(res.endpoints[0].path, "/v1/users");
  });

  it("falls back to plain JSON import", () => {
    const res = parseImportPayload(JSON.stringify({ hello: "world" }));
    assert.equal(res.format, "json");
    assert.equal(res.endpoints[0].path, "/imported");
  });
});

describe("resource-generator: DSL & presets", () => {
  it("generates 5 REST endpoints from DSL with inferred Faker fields", () => {
    const eps = generateFromDsl("customers: name, email, active");
    assert.equal(eps.length, 5);
    assert.deepEqual(
      eps.map((e) => `${e.method} ${e.path}`),
      [
        "GET /customers",
        "GET /customers/:id",
        "POST /customers",
        "PATCH /customers/:id",
        "DELETE /customers/:id",
      ]
    );
    const listBody = JSON.parse(eps[0].responseBody);
    assert.equal(listBody.data.$repeat, 5);
    assert.equal(listBody.data.$item.email, "{{faker.internet.email}}");
  });

  it("includes GraphQL preset", () => {
    const gql = RESOURCE_PRESETS.graphql.endpoints();
    assert.equal(gql.length, 2);
    assert.equal(gql[0].path, "/graphql/GetUsers");
  });
});
