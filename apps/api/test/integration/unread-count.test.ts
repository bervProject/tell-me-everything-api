/**
 * Feature: testing-docs-notification-ecs, Property 7: Unread count matches the reference model
 *
 * **Validates: Requirements 4.5, 4.7**
 */
import fc from "fast-check";
import { startApp, stopApp, TestContext } from "./setup";

describe("Property 7: Unread count matches the reference model", () => {
  let ctx: TestContext;
  let originalEmailCreate: unknown;

  const models = () => ctx.app.get("sequelizeClient").models as any;

  beforeAll(async () => {
    ctx = await startApp();
    // Email delivery is not under test: stub it.
    const email = ctx.app.service("email") as any;
    originalEmailCreate = email.create;
    email.create = async (data: unknown) => data;
  });

  afterAll(async () => {
    (ctx.app.service("email") as any).create = originalEmailCreate;
    await models().message.destroy({ where: {} });
    await stopApp();
  });

  // A small pool makes collisions with the querying user likely.
  const emailArb = fc
    .constantFrom("a", "b", "c", "d")
    .map((local) => `${local}@example.com`);

  const messageArb = fc.record({
    to: fc.option(emailArb, { nil: null }),
    openedAt: fc.option(
      fc.date({
        min: new Date("2020-01-01"),
        max: new Date("2030-01-01"),
        noInvalidDate: true,
      }),
      { nil: null },
    ),
  });

  it("returns total equal to the number of unread messages for the user", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(messageArb, { maxLength: 15 }),
        emailArb,
        async (messages, userEmail) => {
          await models().message.destroy({ where: {} });
          if (messages.length > 0) {
            await models().message.bulkCreate(
              messages.map((m, i) => ({
                text: `text-${i}`,
                messagePassword: "hashed-not-used",
                createdBy: "sender@example.com",
                to: m.to,
                openedAt: m.openedAt,
              })),
            );
          }

          const expected = messages.filter(
            (m) => m.to === userEmail && m.openedAt === null,
          ).length;

          // A non-admin user, so the find hook scopes results to their email.
          const result: any = await ctx.app.service("message").find({
            query: { openedAt: null, $limit: 0 },
            user: { email: userEmail, permissions: ["user"] },
          } as any);

          expect(result.total).toBe(expected);
        },
      ),
      { numRuns: 100 },
    );
  });
});
