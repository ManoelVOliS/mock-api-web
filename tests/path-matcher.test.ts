import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { matchPath, normalizePath } from "../src/lib/path-matcher.ts";

describe("path-matcher", () => {
  it("normalizes leading and trailing slashes", () => {
    assert.equal(normalizePath("users"), "/users");
    assert.equal(normalizePath("/users/"), "/users");
    assert.equal(normalizePath("/"), "/");
    assert.equal(normalizePath(""), "/");
  });

  it("matches exact routes", () => {
    const res = matchPath("/products", "/products");
    assert.equal(res.matched, true);
    assert.equal(res.exact, true);
    assert.deepEqual(res.params, {});
  });

  it("extracts :param and {param} dynamic segments", () => {
    const res1 = matchPath("/users/:id/orders/:orderId", "/users/42/orders/abc");
    assert.equal(res1.matched, true);
    assert.equal(res1.exact, false);
    assert.deepEqual(res1.params, { id: "42", orderId: "abc" });

    const res2 = matchPath("/items/{slug}", "/items/teclado-rgb");
    assert.equal(res2.matched, true);
    assert.deepEqual(res2.params, { slug: "teclado-rgb" });
  });

  it("rejects mismatched paths or segment counts", () => {
    assert.equal(matchPath("/users/:id", "/users").matched, false);
    assert.equal(matchPath("/users/:id", "/products/123").matched, false);
  });
});
