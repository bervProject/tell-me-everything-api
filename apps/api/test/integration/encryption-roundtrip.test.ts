import fc from "fast-check";
import { startApp, stopApp, TestContext } from "./setup";
import { createMessage, getMessage } from "./helpers";

describe("message encryption round trip", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startApp();
  });

  afterAll(async () => {
    await stopApp();
  });

  // Feature: testing-docs-notification-ecs, Property 1: Encryption round trip
  // **Validates: Requirements 1.2, 1.3**
  it("opens with the same password to the original text and stores different text", async () => {
    await fc.assert(
      fc.asyncProperty(
        // Printable ASCII keeps the encrypted text within STRING(4096) and avoids NUL bytes.
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.string({ minLength: 1, maxLength: 64 }),
        async (text, messagePassword) => {
          const created = await createMessage(ctx.app, {
            text,
            messagePassword,
          });

          const stored = await getMessage(ctx.app, created.id);
          expect(stored.text).not.toBe(text);

          const opened = await getMessage(ctx.app, created.id, messagePassword);
          expect(opened.text).toBe(text);
        },
      ),
      { numRuns: 100 },
    );
  });
});
