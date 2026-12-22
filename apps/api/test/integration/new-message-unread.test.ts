/**
 * Feature: testing-docs-notification-ecs, Property 5: New messages are unread
 *
 * **Validates: Requirements 4.2**
 */
import fc from "fast-check";
import { startApp, stopApp, TestContext } from "./setup";

describe("Property 5: New messages are unread", () => {
  let ctx: TestContext;
  let originalEmailCreate: unknown;

  beforeAll(async () => {
    ctx = await startApp();
    // Creating a message with `to` sends an email through SES and stores it in
    // MongoDB. Neither is under test here, so skip that side effect only.
    const email = ctx.app.service("email") as any;
    originalEmailCreate = email.create;
    email.create = async (data: unknown) => data;
  });

  afterAll(async () => {
    (ctx.app.service("email") as any).create = originalEmailCreate;
    await stopApp();
  });

  const sender = {
    email: "sender@example.com",
    permissions: "admin",
  };

  const recipientArb = fc.option(
    fc
      .stringMatching(/^[a-z][a-z0-9]{0,15}$/)
      .map((local) => `${local}@example.com`),
    { nil: undefined },
  );

  it("creates messages with openedAt empty", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.string({ minLength: 1, maxLength: 64 }),
        recipientArb,
        async (text, messagePassword, to) => {
          const created: any = await ctx.app.service("message").create(
            { text, messagePassword, ...(to ? { to } : {}) } as any,
            {
              user: sender,
            } as any,
          );

          expect(created.openedAt ?? null).toBeNull();

          // Also verify the persisted row, not just the create response.
          // Read through the model so no service hook can alter the result.
          const stored = await ctx.app
            .get("sequelizeClient")
            .models.message.findByPk(created.id, { raw: true });
          expect(stored).not.toBeNull();
          expect((stored as any).openedAt ?? null).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});
