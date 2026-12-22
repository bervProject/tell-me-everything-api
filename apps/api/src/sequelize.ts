import { DataTypes, Sequelize } from "sequelize";
import { Application } from "./declarations";
import logger from "./logger";

// sync() does not alter existing tables, so add `openedAt` only when missing.
// Existing rows keep openedAt = NULL (unread).
export async function addOpenedAtColumn(sequelize: Sequelize): Promise<void> {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("message");
  if (!("openedAt" in columns)) {
    await queryInterface.addColumn("message", "openedAt", {
      type: DataTypes.DATE,
      allowNull: true,
    });
  }
}

export default function (app: Application): void {
  const connectionString = app.get("postgres");
  const sequelize = new Sequelize(connectionString, {
    dialect: "postgres",
    logging: false,
    define: {
      freezeTableName: true,
    },
  });
  const oldSetup = app.setup;

  app.set("sequelizeClient", sequelize);

  app.setup = function (...args) {
    const result = oldSetup.apply(this, args);

    // Set up data relationships
    const models = sequelize.models;
    Object.keys(models).forEach((name) => {
      if ("associate" in models[name]) {
        (models[name] as any).associate(models);
      }
    });

    // Sync to the database
    app.set(
      "sequelizeSync",
      sequelize
        .sync()
        .then(() => addOpenedAtColumn(sequelize))
        .catch((err) => logger.error(JSON.stringify(err))),
    );

    return result;
  };
}
