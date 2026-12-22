/**
 * Example integration tests: unauthenticated unread count, the `openedAt`
 * migration with seeded rows, and the health route.
 *
 * **Validates: Requirements 4.6, 4.10, 7.3**
 */
import request from "supertest";
import { addOpenedAtColumn } from "../../src/sequelize";
import { startApp, stopApp, TestContext } from "./setup";

describe("Example integration tests", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startApp();
  });

  afterAll(async () => {
    await stopApp();
  });

  it("rejects an unauthenticated unread count query with NotAuthenticated (Req 4.6)", async () => {
    const res = await request(ctx.url).get("/message?openedAt=null");

    expect(res.status).toBe(401);
    expect(res.body.name).toBe("NotAuthenticated");
  });

  it("GET /health returns 200 and { status: 'ok' } (Req 7.3)", async () => {
    const res = await request(ctx.url).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  describe("openedAt migration (Req 4.10)", () => {
    const backupTable = "message_migration_backup";
    const seededId = "11111111-1111-4111-8111-111111111111";

    // The migration targets the `message` table, so swap in a legacy-shaped
    // table for the test and restore the real one afterwards.
    beforeAll(async () => {
      const sequelize = ctx.app.get("sequelizeClient");
      await sequelize.query(`DROP TABLE IF EXISTS "${backupTable}"`);
      await sequelize.query(`ALTER TABLE "message" RENAME TO "${backupTable}"`);
      await sequelize.query(`
        CREATE TABLE "message" (
          "id" UUID PRIMARY KEY,
          "text" VARCHAR(4096) NOT NULL,
          "messagePassword" VARCHAR(255) NOT NULL,
          "to" VARCHAR(255),
          "createdBy" VARCHAR(255) NOT NULL,
          "updatedBy" VARCHAR(255),
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
          "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        )
      `);
      await sequelize.query(
        `INSERT INTO "message"
           ("id", "text", "messagePassword", "to", "createdBy", "createdAt", "updatedAt")
         VALUES (:id, 'legacy text', 'legacy-hash', 'legacy@example.com',
                 'legacy@example.com', NOW(), NOW())`,
        { replacements: { id: seededId } },
      );
    });

    afterAll(async () => {
      const sequelize = ctx.app.get("sequelizeClient");
      await sequelize.query(`DROP TABLE IF EXISTS "message"`);
      await sequelize.query(`ALTER TABLE "${backupTable}" RENAME TO "message"`);
    });

    it("adds openedAt and keeps seeded rows with openedAt null", async () => {
      const sequelize = ctx.app.get("sequelizeClient");
      const before = await sequelize
        .getQueryInterface()
        .describeTable("message");
      expect(before).not.toHaveProperty("openedAt");

      await addOpenedAtColumn(sequelize);

      const after = await sequelize
        .getQueryInterface()
        .describeTable("message");
      expect(after).toHaveProperty("openedAt");

      const [rows] = await sequelize.query(
        `SELECT "id", "text", "openedAt" FROM "message"`,
      );
      expect(rows).toHaveLength(1);
      expect((rows as any[])[0]).toMatchObject({
        id: seededId,
        text: "legacy text",
        openedAt: null,
      });

      // Running it again is a no-op.
      await expect(addOpenedAtColumn(sequelize)).resolves.toBeUndefined();
    });
  });
});
