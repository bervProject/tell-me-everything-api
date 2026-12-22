/**
 * Feature: testing-docs-notification-ecs, Property 6: First open sets `openedAt` and later opens keep it
 *
 * **Validates: Requirements 4.3, 4.4**
 */
import fc from "fast-check";
import { startApp, stopApp, TestContext } from "./setup";
import { createMessage, getMessage } from "./helpers";

/* eslint-disable @typescript-eslint/no-explicit-any */
describe("Property 6: First open sets `openedAt` and later opens keep it", () => {
  let ctx: TestContext;
  let originalEmailCreate: unknown;

  beforeAll(async () => {
    ctx = await startApp();
    // Creating a message with `to` sends an email and stores it in MongoDB.
    // Neither is under test here, so skip that side effect only.
    const email = ctx.app.service("email") as any;
    originalEmailCreate = email.create;
    email.create = async (data: unknown) => data;
  });

  afterAll(async () => {
    (ctx.app.service("email") as any).create = originalEmailCreate;
    await stopApp();
  });

  /** Reads the persisted `openedAt` through the model, bypassing service hooks. */
  async function storedOpenedAt(id: string): Promise<number | null> {
    const row: any = await ctx.app
      .get("sequelizeClient")
      .models.message.findByPk(id, { raw: true });
    return row.openedAt ? new Date(row.openedAt).getTime() : null;
  }

  it("sets openedAt on the first open and keeps it on later opens", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.string({ minLength: 1, maxLength: 64 }),
        fc.integer({ min: 1, max: 4 }),
        async (text, messagePassword, opens) => {
          const created = await createMessage(ctx.app, {
            text,
            messagePassword,
          });
          expect(await storedOpenedAt(created.id)).toBeNull();

          const first = await getMessage(ctx.app, created.id, messagePassword);
          expect(first.text).toBe(text);
          const firstValue = await storedOpenedAt(created.id);
          expect(firstValue).not.toBeNull();

          for (let i = 1; i < opens; i++) {
            const again = await getMessage(
              ctx.app,
              created.id,
              messagePassword,
            );
            expect(again.text).toBe(text);
            expect(await storedOpenedAt(created.id)).toBe(firstValue);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
