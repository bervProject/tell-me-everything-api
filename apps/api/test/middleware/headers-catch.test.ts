import headersCatch from "../../src/middleware/headers-catch";

describe("headers-catch middleware", () => {
  it("copies request headers to req.feathers.headers and calls next", () => {
    const req: any = { headers: { "x-test": "1" } };
    const next = jest.fn();
    headersCatch()(req, {}, next);
    expect(req.feathers.headers).toBe(req.headers);
    expect(next).toHaveBeenCalledWith();
  });

  it("preserves existing req.feathers properties", () => {
    const req: any = { headers: {}, feathers: { a: 1 } };
    headersCatch()(req, {}, jest.fn());
    expect(req.feathers.a).toBe(1);
  });
});
