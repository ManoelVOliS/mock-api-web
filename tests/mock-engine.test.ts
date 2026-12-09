import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateRules,
  renderDynamicResponse,
  type MockRule,
} from "../src/lib/mock-engine.ts";

describe("mock-engine: templates & Faker.js", () => {
  it("replaces uuid, isoDate, param, query, header and faker placeholders", () => {
    const template = JSON.stringify({
      id: "{{uuid}}",
      at: "{{isoDate}}",
      userId: "{{param.id}}",
      q: "{{query.search}}",
      auth: "{{header.authorization}}",
      name: "{{faker.person.fullName}}",
      email: "{{faker.internet.email}}",
    });

    const output = renderDynamicResponse(
      template,
      { id: "99" },
      { search: "mouse" },
      { authorization: "Bearer xyz" }
    );
    const parsed = JSON.parse(output);

    assert.match(parsed.id, /^[0-9a-f-]{36}$/i);
    assert.ok(!Number.isNaN(Date.parse(parsed.at)));
    assert.equal(parsed.userId, "99");
    assert.equal(parsed.q, "mouse");
    assert.equal(parsed.auth, "Bearer xyz");
    assert.ok(parsed.name.length > 2 && !parsed.name.includes("{{"));
    assert.ok(parsed.email.includes("@"));
  });

  it("expands $repeat dynamic arrays with unique items and index", () => {
    const template = JSON.stringify({
      items: {
        $repeat: 4,
        $item: {
          id: "{{uuid}}",
          idx: "{{index}}",
          name: "{{faker.person.fullName}}",
        },
      },
    });

    const parsed = JSON.parse(renderDynamicResponse(template, {}, {}, {}));
    assert.equal(Array.isArray(parsed.items), true);
    assert.equal(parsed.items.length, 4);
    assert.equal(parsed.items[0].idx, "1");
    assert.equal(parsed.items[3].idx, "4");
    assert.notEqual(parsed.items[0].id, parsed.items[1].id);
  });
});

describe("mock-engine: conditional rules", () => {
  const rules: MockRule[] = [
    {
      id: "r1",
      enabled: true,
      target: "header",
      key: "Authorization",
      operator: "missing",
      value: "",
      statusCode: 401,
      responseBody: JSON.stringify({
        error: "Unauthorized",
        message: "Header Authorization ausente",
      }),
    },
    {
      id: "r2",
      enabled: true,
      target: "query",
      key: "mode",
      operator: "equals",
      value: "empty",
      statusCode: 200,
      responseBody: JSON.stringify({ data: [] }),
    },
    {
      id: "r3",
      enabled: false,
      target: "param",
      key: "id",
      operator: "equals",
      value: "0",
      statusCode: 404,
      responseBody: JSON.stringify({ error: "Not found" }),
    },
  ];

  it("triggers 401 rule with non-empty JSON body when Authorization header is missing", () => {
    const matched = evaluateRules(rules, { headers: {}, query: {}, params: {} });
    assert.ok(matched);
    assert.equal(matched.statusCode, 401);
    const body = JSON.parse(matched.responseBody);
    assert.equal(body.error, "Unauthorized");
  });

  it("skips 401 rule when Authorization header exists and matches query rule", () => {
    const matched = evaluateRules(rules, {
      headers: { authorization: "Bearer ok" },
      query: { mode: "empty" },
      params: {},
    });
    assert.ok(matched);
    assert.equal(matched.id, "r2");
    assert.deepEqual(JSON.parse(matched.responseBody), { data: [] });
  });

  it("ignores disabled rules", () => {
    const matched = evaluateRules(rules, {
      headers: { authorization: "Bearer ok" },
      query: {},
      params: { id: "0" },
    });
    assert.equal(matched, null);
  });
});
