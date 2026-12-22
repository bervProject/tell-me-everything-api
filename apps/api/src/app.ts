// Must stay first: sets NODE_CONFIG_DIR before @feathersjs/configuration loads.
import { appRoot } from "./app-root";
import path from "path";
import favicon from "serve-favicon";
import compress from "compression";
import helmet from "helmet";
import cors from "cors";

import { feathers } from "@feathersjs/feathers";
import configuration from "@feathersjs/configuration";
import express, {
  errorHandler,
  json,
  notFound,
  urlencoded,
  rest,
  static as staticFiles,
} from "@feathersjs/express";
import socketio from "@feathersjs/socketio";

import { Application } from "./declarations";
import logger from "./logger";
import middleware from "./middleware";
import captureLineRawBody from "./middleware/raw-body";
import services from "./services";
import appHooks from "./app.hooks";
import channels from "./channels";
import sequelize from "./sequelize";
import authentication from "./authentication";
import mongodb from "./mongodb";
// Don't remove this comment. It's needed to format import lines nicely.

const app: Application = express(feathers());

// Load app configuration
app.configure(configuration());
// Enable security, CORS, compression, favicon and body parsing
app.use(helmet());
app.use(cors());
// @ts-expect-error different type
app.use(compress());
// Keep the raw bytes of the LINE webhook body: the LINE middleware signs
// `req.rawBody`, and json() consumes the stream before it runs.
app.use(json({ verify: captureLineRawBody }));
app.use(urlencoded({ extended: true }));
// Resolve the public folder relative to the app folder, not process.cwd()
const publicDir = path.resolve(appRoot, app.get("public"));
// @ts-expect-error different type
app.use(favicon(path.join(publicDir, "favicon.ico")));
// Host the public folder
app.use("/", staticFiles(publicDir));

// Set up Plugins and providers
app.configure(rest());
app.configure(socketio());

app.configure(sequelize);

app.configure(mongodb);

// Configure other middleware (see `middleware/index.js`)
app.configure(middleware);
app.configure(authentication);
// Set up our services (see `services/index.js`)
app.configure(services);
// Set up event channels (see channels.js)
app.configure(channels);

// Liveness probe used by the ECS health check and the deploy workflow
// (`app.get` is the Feathers config getter, so register a middleware instead.)
app.use("/health", (req: any, res: any, next: any) => {
  if (req.method !== "GET") return next();
  res.status(200).json({ status: "ok" });
});

// Configure a middleware for 404s and the error handler
app.use(notFound());
app.use(errorHandler({ logger } as any));

app.hooks(appHooks);

export default app;
