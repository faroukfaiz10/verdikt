import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { isolatedVitest } from "../../scripts/test-env/vitest-options.mts";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    conditions: ["source"],
    alias: [{ find: /^~\/(.*)$/, replacement: `${resolve(root, "src")}/$1` }],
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
    include: ["src/**/*.spec.ts", "test/**/*.spec.ts"],
    hookTimeout: 180_000,
    testTimeout: 60_000,
  },
});
