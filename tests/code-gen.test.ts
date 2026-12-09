import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateTsAndZod } from "../src/lib/code-gen.ts";

describe("code-gen: TypeScript & Zod", () => {
  it("generates TypeScript interface and Zod schema including $repeat arrays", () => {
    const body = JSON.stringify({
      requestId: "{{uuid}}",
      users: {
        $repeat: 5,
        $item: {
          id: "{{uuid}}",
          email: "{{faker.internet.email}}",
          active: true,
        },
      },
    });

    const { ts, zod } = generateTsAndZod("/users", body);

    assert.ok(ts.includes("export interface UsersResponse"));
    assert.ok(ts.includes("requestId: string;"));
    assert.ok(ts.includes("active: boolean;"));
    assert.ok(zod.includes('import { z } from "zod";'));
    assert.ok(zod.includes("z.string().uuid()"));
    assert.ok(zod.includes("z.string().email()"));
    assert.ok(zod.includes("z.array("));
  });

  it("handles invalid JSON gracefully", () => {
    const { ts, zod } = generateTsAndZod("/broken", "{ invalid");
    assert.ok(ts.includes("JSON inválido"));
    assert.ok(zod.includes("JSON inválido"));
  });
});
