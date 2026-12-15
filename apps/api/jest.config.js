module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  collectCoverage: true,
  globals: {
    "ts-jest": {
      tsconfig: "<rootDir>/tsconfig.test.json",
    },
  },
  transform: {
    "^.+\\.ts?$": "ts-jest",
    "^.+\\.(js|jsx|mjs)$": "babel-jest",
  },
  // Dependencies are hoisted to the monorepo root node_modules, so match any
  // node_modules folder. uuid and config ship ESM and must still be transformed.
  transformIgnorePatterns: ["/node_modules/(?!(uuid|config)/)"],
  collectCoverageFrom: ["**/src/**/*.{ts,tsx}"],
  coverageDirectory: "./coverage/",
};
