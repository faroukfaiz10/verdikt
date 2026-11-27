import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { isolatedVitest } from "../../scripts/test-env/vitest-options.mts";

export default defineConfig({
  resolve: {
    conditions: ["source"],
  },
  ssr: {
    resolve: {
      conditions: ["source"],
    },
  },
  test: {
    ...isolatedVitest(["reflect-metadata"]),
    fsModuleCachePath: fileURLToPath(
      new URL("node_modules/.vitest-cache", import.meta.url),
    ),
    include: ["src/**/*.spec.ts", "scripts/**/*.spec.ts"],
    environment: "node",
    globalSetup: ["test/vitest.global-setup.ts"],
  },
});
