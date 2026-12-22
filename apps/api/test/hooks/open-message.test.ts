import AES from "crypto-js/aes";
import openMessage from "../../src/hooks/open-message";

const makeCtx = (result: any, headers: any, patch: jest.Mock) =>
  ({
    id: 1,
    params: { headers },
    result,
    app: { service: () => ({ patch }) },
  }) as any;

describe("Hook 'open-message'", () => {
  it("returns the context untouched without a key header", async () => {
    const patch = jest.fn();
    const ctx = makeCtx({ text: "x" }, {}, patch);
    const out: any = await (openMessage() as any)(ctx);
    expect(out.result.text).toBe("x");
    expect(patch).not.toHaveBeenCalled();
  });

  it("decrypts the text and sets openedAt on first open", async () => {
    const patch = jest.fn().mockResolvedValue({});
    const text = AES.encrypt("hello", "pw").toString();
    const ctx = makeCtx({ text, openedAt: null }, { key: "pw" }, patch);
    const out: any = await (openMessage() as any)(ctx);
    expect(out.result.text).toBe("hello");
    expect(out.result.openedAt).toBeInstanceOf(Date);
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("keeps an existing openedAt and does not patch", async () => {
    const patch = jest.fn();
    const openedAt = new Date(0);
    const text = AES.encrypt("hello", "pw").toString();
    const ctx = makeCtx({ text, openedAt }, { key: "pw" }, patch);
    const out: any = await (openMessage() as any)(ctx);
    expect(out.result.text).toBe("hello");
    expect(out.result.openedAt).toBe(openedAt);
    expect(patch).not.toHaveBeenCalled();
  });

  it("still returns the text when the patch fails", async () => {
    const patch = jest.fn().mockRejectedValue(new Error("boom"));
    const text = AES.encrypt("hello", "pw").toString();
    const ctx = makeCtx({ text, openedAt: null }, { key: "pw" }, patch);
    const out: any = await (openMessage() as any)(ctx);
    expect(out.result.text).toBe("hello");
    expect(out.result.openedAt).toBeNull();
  });
});
