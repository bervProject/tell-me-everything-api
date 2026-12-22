import normalizeNullQuery from "../../src/hooks/normalize-null-query";

const run = (hook: any, ctx: any) => hook(ctx);

describe("Hook 'normalize-null-query'", () => {
  it("maps the string 'null' to null for listed fields only", () => {
    const ctx: any = {
      params: { query: { openedAt: "null", other: "null", to: "a" } },
    };
    run(normalizeNullQuery("openedAt"), ctx);
    expect(ctx.params.query).toEqual({
      openedAt: null,
      other: "null",
      to: "a",
    });
  });

  it("keeps real null and other values unchanged", () => {
    const ctx: any = { params: { query: { openedAt: null, x: 1 } } };
    run(normalizeNullQuery("openedAt", "x"), ctx);
    expect(ctx.params.query).toEqual({ openedAt: null, x: 1 });
  });

  it("returns the context when there is no query", () => {
    const ctx: any = { params: {} };
    expect(run(normalizeNullQuery("openedAt"), ctx)).toBe(ctx);
  });
});
