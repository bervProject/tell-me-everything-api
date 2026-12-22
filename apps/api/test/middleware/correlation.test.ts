import { createNamespace } from "cls-hooked";
import correlation from "../../src/middleware/correlation";

describe("correlation middleware", () => {
  it("sets a correlation id on req.feathers and in the namespace", () => {
    const ns = createNamespace("correlation-test");
    const req: any = {};
    let seen: unknown;
    correlation(ns)(req, {}, () => {
      seen = ns.get("correlationId");
    });
    expect(req.feathers.correlationId).toEqual(expect.any(String));
    expect(seen).toBe(req.feathers.correlationId);
  });

  it("keeps existing req.feathers and generates distinct ids", () => {
    const ns = createNamespace("correlation-test-2");
    const a: any = { feathers: { keep: 1 } };
    const b: any = {};
    correlation(ns)(a, {}, () => undefined);
    correlation(ns)(b, {}, () => undefined);
    expect(a.feathers.keep).toBe(1);
    expect(a.feathers.correlationId).not.toBe(b.feathers.correlationId);
  });
});
