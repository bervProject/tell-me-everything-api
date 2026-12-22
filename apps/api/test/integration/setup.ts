/**
 * Integration test harness. Boots the real Feathers app from `src/app.ts`
 * against the Postgres configured in `config/test.json`.
 *
 * Set `TEST_POSTGRES_URL` to point at a different Postgres instance (CI does
 * this). The override is passed through `NODE_CONFIG` before the app is
 * loaded, so `config/test.json` stays the default.
 */
import type { Server } from "http";
import type { Application } from "../../src/declarations";

export interface TestContext {
  app: Application;
  server: Server;
  /** Base URL of the running server, for supertest or fetch. */
  url: string;
}

let context: TestContext | undefined;

export async function startApp(): Promise<TestContext> {
  if (context) {
    return context;
  }
  process.env.NODE_ENV = "test";
  if (process.env.TEST_POSTGRES_URL) {
    process.env.NODE_CONFIG = JSON.stringify({
      postgres: process.env.TEST_POSTGRES_URL,
    });
  }
  // Import after the environment is prepared: configuration is read on load.
  const { default: app } = await import("../../src/app");
  // Port 0 lets the OS pick a free port, so suites never collide.
  const server: Server = await app.listen(0);
  // Wait for sequelize.sync() so tables exist before tests run.
  await app.get("sequelizeSync");
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  context = { app, server, url: `http://localhost:${port}` };
  return context;
}

export async function stopApp(): Promise<void> {
  if (!context) {
    return;
  }
  const { app, server } = context;
  context = undefined;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await app.get("sequelizeClient")?.close();
}
