import emailUser from "../../src/hooks/email-user";

describe("Hook 'email-user'", () => {
  it("sends an invitation email to the new user", async () => {
    const create = jest.fn().mockResolvedValue({});
    const ctx: any = {
      result: { email: "u@x.y" },
      app: { get: () => "https://front.example", service: () => ({ create }) },
    };
    expect(await (emailUser() as any)(ctx)).toBe(ctx);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "u@x.y",
        subject: "You're invited to secret message site",
      }),
    );
  });
});
