// Initializes the `line-bot` service on path `/line-bot`
import type { MongoDBAdapterOptions } from "@feathersjs/mongodb";
import { middleware } from "@line/bot-sdk";
import { Application } from "../../declarations";
import lineBotMiddleware from "../../middleware/line-bot-middleware";
import { LineBot } from "./line-bot.class";
import hooks from "./line-bot.hooks";

// Add this service to the service type index
declare module "../../declarations" {
  interface ServiceTypes {
    "line-bot": LineBot;
  }
}

export default function (app: Application): void {
  const options: MongoDBAdapterOptions = {
    paginate: app.get("paginate"),
    Model: app.get("mongoClient")?.then((db: any) => db.collection("linebot")),
  };

  const lineConfig = {
    channelAccessToken: app.get("lineAccessToken"),
    channelSecret: app.get("lineSecret"),
  };
  // Initialize our service with any options it requires. The LINE middleware
  // is listed before the service (Feathers' `express.before`), so the signature is verified before `create`.
  // @ts-expect-error different type (duplicate @types/express versions)
  app.use(
    "line-bot",
    middleware(lineConfig),
    lineBotMiddleware(),
    new LineBot(options),
  );
  // Get our initialized service so that we can register hooks
  const service = app.service("line-bot");

  service.hooks(hooks);
}
