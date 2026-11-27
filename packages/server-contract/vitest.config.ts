import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import {
  isolatedVitest,
  testSuites,
} from "../../scripts/test-env/vitest-options.mts";

export default defineConfig({
  test: {
    ...isolatedVitest(),
    fsModuleCachePath: fileURLToPath(
      new URL("node_modules/.vitest-cache", import.meta.url),
    ),
    ...testSuites({
      unit: ["src/**/*.spec.ts", "test/**/*.spec.ts"],
      integration: ["test/compatibility-guard.spec.ts"],
    }),
    environment: "node",
    hookTimeout: 180_000,
    testTimeout: 60_000,
  },
});
