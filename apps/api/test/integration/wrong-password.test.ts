/**
 * Feature: testing-docs-notification-ecs, Property 2: Wrong password is rejected
 *
 * For any message created with password P and any password Q != P, opening the
 * message with Q fails with Forbidden, returns no text and leaves it unread.
 *
 * **Validates: Requirements 1.4**
 */
import fc from "fast-check";
import { startApp, stopApp, TestContext } from "./setup";

jest.setTimeout(300000);

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyService = {
  create(data: any, params?: any): Promise<any>;
  get(id: any, params?: any): Promise<any>;
};

const admin = { email: "admin@wrong-password.test", permissions: ["admin"] };

describe("Feature: testing-docs-notification-ecs, Property 2: Wrong password is rejected", () => {
  let ctx: TestContext;
  let recipient: { id: string; email: string };

  beforeAll(async () => {
    ctx = await startApp();
    // No SMTP or MongoDB in tests: short-circuit the email service.
    ctx.app.service("email").hooks({
      before: {
        create: [
          async (context: any) => {
            context.result = { ...context.data };
            return context;
          },
        ],
      },
    });
    const email = `recipient-${Date.now()}@wrong-password.test`;
    recipient = await (
      ctx.app.service("users") as unknown as AnyService
    ).create(
      { email, password: "login-password" },
      { canAll: true, user: admin },
    );
  });

  afterAll(async () => {
    await stopApp();
  });

  it("rejects every password that differs from the one used to create the message", async () => {
    const passwordArb = fc.string({ minLength: 1, maxLength: 40 });
    const textArb = fc.string({ minLength: 1, maxLength: 200 });

    await fc.assert(
      fc.asyncProperty(
        textArb,
        passwordArb,
        passwordArb,
        async (text, password, other) => {
          fc.pre(other !== password);

          const created = await (
            ctx.app.service("message") as unknown as AnyService
          ).create(
            { text, messagePassword: password, to: recipient.email },
            { user: admin },
          );

          const user = { ...recipient, permissions: [] };

          let error: { name?: string; code?: number } | undefined;
          let result: unknown;
          try {
            result = await ctx.app
              .service("message")
              .get(created.id, { user, headers: { key: other } } as any);
          } catch (e) {
            error = e as { name?: string; code?: number };
          }
          expect(error?.name).toBe("Forbidden");
          expect(error?.code).toBe(403);
          expect(result).toBeUndefined();

          // The failed attempt must not mark the message as opened.
          const stored = await (
            ctx.app.service("message") as unknown as AnyService
          ).get(created.id, { user });
          expect(stored.openedAt ?? null).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});
