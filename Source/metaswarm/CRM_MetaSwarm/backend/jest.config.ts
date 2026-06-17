import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  setupFiles: ["<rootDir>/src/test-setup.ts"],
  roots: ["<rootDir>/src"],
  testMatch: [
    "<rootDir>/src/contract/**/*.test.ts",
    "<rootDir>/src/integration/**/*.test.ts",
    "<rootDir>/src/unit/**/*.test.ts",
    "**/__tests__/**/*.test.ts",
  ],
  moduleFileExtensions: ["ts", "js", "json"],
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      {
        tsconfig: {
          strict: true,
          noImplicitAny: true,
        },
      },
    ],
  },
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/**/*.test.ts",
    "!src/**/*.spec.ts",
    "!src/**/*.d.ts",
    "!src/db/migrations/**",
    "!src/server.ts",
  ],
  coverageThreshold: {
    global: {
      branches: 100,
      functions: 100,
      lines: 100,
      statements: 100,
    },
  },
  coverageDirectory: "coverage",
  verbose: true,
};

export default config;
