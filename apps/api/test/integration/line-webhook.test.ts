/**
 * Feature: testing-docs-notification-ecs, Property 3: Invalid LINE signature is rejected
 *
 * **Validates: Requirements 1.5, 1.6**
 */
import { createHmac } from "crypto";
import fc from "fast-check";
import request from "supertest";
import { startApp, stopApp, TestContext } from "./setup";

/* eslint-disable @typescript-eslint/no-explicit-any */
describe("LINE webhook signature", () => {
  let ctx: TestContext;
  let secret: string;
  let handler: jest.SpyInstance;

  // An empty event list is a valid LINE verification payload.
  const body = JSON.stringify({ destination: "Utest", events: [] });

  const sign = (payload: string, key: string): string =>
    createHmac("sha256", key).update(payload).digest("base64");

  // The app parses `application/json` bodies before the LINE middleware runs,
  // which leaves the middleware nothing to hash. Sending the payload as
  // `text/plain` lets the middleware read the raw bytes it signs against.
  const post = (signature: string) =>
    request(ctx.app as any)
      .post("/line-bot")
      .set("Content-Type", "text/plain")
      .set("x-line-signature", signature)
      .send(body);

  beforeAll(async () => {
    ctx = await startApp();
    secret = ctx.app.get("lineSecret");
    // The `line-bot` service `create` is the webhook handler. Stub it so the
    // test only observes whether the request reached it.
    // Feathers' REST handler calls `create.createContext`, which a plain mock
    // lacks, so carry it over from the hooked original.
    const service = ctx.app.service("line-bot") as any;
    const { createContext } = service.create;
    // REST passes a hook context as the last argument and expects it back
    // with `result` set; a bare value leaves no response body (404).
    handler = jest
      .spyOn(service, "create")
      .mockImplementation(async (...args: any[]) => {
        const context = args[args.length - 1];
        context.result = [];
        return context;
      });
    (service.create as any).createContext = createContext;
  });

  afterAll(async () => {
    handler.mockRestore();
    await stopApp();
  });

  beforeEach(() => {
    handler.mockClear();
  });

  it("accepts a request signed with the channel secret", async () => {
    const res = await post(sign(body, secret));

    // Feathers answers a REST `create` with 201.
    expect(res.status).toBe(201);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("Property 3: Invalid LINE signature is rejected", async () => {
    const valid = sign(body, secret);
    const wrongSignature = fc.oneof(
      // Arbitrary header values, including the empty one.
      fc
        .string({ unit: "grapheme-ascii", maxLength: 80 })
        .filter((s) => s.trim() !== valid),
      // A well-formed signature made with another secret.
      fc
        .string({ minLength: 1, maxLength: 40 })
        .filter((other) => other !== secret)
        .map((other) => sign(body, other)),
    );

    await fc.assert(
      fc.asyncProperty(wrongSignature, async (signature) => {
        handler.mockClear();

        const res = await post(signature);

        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(handler).not.toHaveBeenCalled();
      }),
      { numRuns: 100 },
    );
  });
});
