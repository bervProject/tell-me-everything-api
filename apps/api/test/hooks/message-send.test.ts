import messageSend from "../../src/hooks/message-send";

const makeCtx = (result: any, create: jest.Mock) =>
  ({
    result,
    app: {
      get: () => "https://front.example",
      service: () => ({ create }),
    },
  }) as any;

describe("Hook 'message-send'", () => {
  it("sends an email to the recipient", async () => {
    const create = jest.fn().mockResolvedValue({});
    const ctx = makeCtx({ to: "a@b.c", createdBy: "me", text: "hi" }, create);
    expect(await (messageSend() as any)(ctx)).toBe(ctx);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "a@b.c",
        subject: "You've got secret message",
      }),
    );
    expect(create.mock.calls[0][0].html).toContain("https://front.example");
  });

  it("does not send when there is no recipient", async () => {
    const create = jest.fn();
    await (messageSend() as any)(makeCtx({ text: "hi" }, create));
    expect(create).not.toHaveBeenCalled();
  });
});
