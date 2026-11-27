import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { isolatedVitest } from "../../scripts/test-env/vitest-options.mts";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@repo\/logging\/(.*)$/,
        replacement: `${resolve(root, "src")}/$1`,
      },
    ],
  },
  test: {
    ...isolatedVitest(),
    fsModuleCachePath: fileURLToPath(
      new URL("node_modules/.vitest-cache", import.meta.url),
    ),
    include: ["src/**/*.spec.ts"],
  },
});
