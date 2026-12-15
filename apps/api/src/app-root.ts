import path from "path";

// Folder of the API app (apps/api in the monorepo, /app in the Docker image).
// Works from both src/ (ts-node, jest) and lib/ (compiled output).
export const appRoot = path.resolve(__dirname, "..");

// The `config` package reads NODE_CONFIG_DIR when it is first required, which
// happens when @feathersjs/configuration is imported. This module must be
// imported before it so config/ resolves relative to the app, not process.cwd().
process.env.NODE_CONFIG_DIR ??= path.join(appRoot, "config");
