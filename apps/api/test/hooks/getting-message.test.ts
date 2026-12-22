import * as argon2 from "argon2";
import gettingMessage from "../../src/hooks/getting-message";

const makeCtx = (id: any, headers: any, data: any) =>
  ({
    id,
    params: { headers },
    app: { service: () => ({ get: jest.fn().mockResolvedValue(data) }) },
  }) as any;

describe("Hook 'getting-message'", () => {
  it("returns undefined without an id", async () => {
    expect(
      await (gettingMessage() as any)(makeCtx(undefined, {}, null)),
    ).toBeUndefined();
  });

  it("returns the context without a key header", async () => {
    const ctx = makeCtx(1, {}, null);
    expect(await (gettingMessage() as any)(ctx)).toBe(ctx);
  });

  it("throws NotFound when the message is missing", async () => {
    await expect(
      (gettingMessage() as any)(makeCtx(1, { key: "pw" }, null)),
    ).rejects.toMatchObject({ name: "NotFound" });
  });

  it("throws Forbidden for a wrong password", async () => {
    const hash = await argon2.hash("right");
    await expect(
      (gettingMessage() as any)(
        makeCtx(1, { key: "wrong" }, { messagePassword: hash }),
      ),
    ).rejects.toMatchObject({ name: "Forbidden" });
  });

  it("passes with the right password", async () => {
    const hash = await argon2.hash("right");
    const ctx = makeCtx(1, { key: "right" }, { messagePassword: hash });
    expect(await (gettingMessage() as any)(ctx)).toBe(ctx);
  });
});
