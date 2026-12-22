import userCreationLimit from "../../src/hooks/user-creation-limit";

describe("Hook 'user-creation-limit'", () => {
  const original = process.env.CAN_ALL;
  afterEach(() => {
    if (original === undefined) delete process.env.CAN_ALL;
    else process.env.CAN_ALL = original;
  });

  it.each([undefined, "true", "false"])(
    "returns the context for CAN_ALL=%s",
    async (v) => {
      if (v === undefined) delete process.env.CAN_ALL;
      else process.env.CAN_ALL = v;
      const ctx: any = { params: { a: 1 } };
      const out: any = await (userCreationLimit() as any)(ctx);
      expect(out).toBe(ctx);
      expect(out.params.a).toBe(1);
    },
  );
});
