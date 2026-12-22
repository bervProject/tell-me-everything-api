// eslint-disable-next-line @typescript-eslint/no-require-imports
const base = require("./jest.config");

// Integration tests need Postgres (see test/integration/setup.ts).
module.exports = {
  ...base,
  collectCoverage: false,
  // The base config ignores test/integration; override it here.
  testPathIgnorePatterns: ["/node_modules/"],
  testMatch: ["<rootDir>/test/integration/**/*.test.ts"],
  testTimeout: 30000,
};
