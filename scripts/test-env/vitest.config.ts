import { defineConfig } from "vitest/config";

import { isolatedVitest } from "./vitest-options.mts";

export default defineConfig({
  test: {
    ...isolatedVitest(),
    include: ["scripts/test-env/*.spec.ts"],
  },
});
