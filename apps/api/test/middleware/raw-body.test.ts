import { createHmac } from "crypto";
import express from "express";
import request from "supertest";
import { middleware } from "@line/bot-sdk";
import captureLineRawBody from "../../src/middleware/raw-body";

const secret = "test-secret";
const body = JSON.stringify({ destination: "U1", events: [] });
const sign = (s: string, key = secret) =>
  createHmac("sha256", key).update(s).digest("base64");

// Mirrors app.ts: json() with the raw-body capture, then the LINE middleware.
const build = (withCapture: boolean) => {
  const app = express();
  app.use(express.json(withCapture ? { verify: captureLineRawBody } : {}));
  const reached = jest.fn();
  app.post("/line-bot", middleware({ channelSecret: secret }), (req, res) => {
    reached(req.body);
    res.sendStatus(200);
  });
  app.use((err: any, _req: any, res: any, _next: any) =>
    res
      .status(err.name === "SignatureValidationFailed" ? 401 : 500)
      .send(err.message),
  );
  return { app, reached };
};

const post = (app: express.Express, signature: string) =>
  request(app)
    .post("/line-bot")
    .set("Content-Type", "application/json")
    .set("x-line-signature", signature)
    .send(body);

describe("LINE webhook with json() body parsing", () => {
  it("rejects a genuine application/json webhook when the raw body is not captured (the bug)", async () => {
    const { app, reached } = build(false);
    const res = await post(app, sign(body));
    expect(res.status).toBe(401);
    expect(reached).not.toHaveBeenCalled();
  });

  it("accepts a genuine application/json webhook with the raw body captured", async () => {
    const { app, reached } = build(true);
    const res = await post(app, sign(body));
    expect(res.status).toBe(200);
    expect(reached).toHaveBeenCalledWith(JSON.parse(body));
  });

  it("still rejects a wrong signature", async () => {
    const { app, reached } = build(true);
    const res = await post(app, sign(body, "other"));
    expect(res.status).toBe(401);
    expect(reached).not.toHaveBeenCalled();
  });

  it("only captures the raw body for the line-bot path", () => {
    const a: any = { originalUrl: "/line-bot" };
    const b: any = { originalUrl: "/message" };
    captureLineRawBody(a, {}, Buffer.from("x"));
    captureLineRawBody(b, {}, Buffer.from("x"));
    expect(a.rawBody).toEqual(Buffer.from("x"));
    expect(b.rawBody).toBeUndefined();
  });
});
