import { defineConfig } from "tsdown";

const shared = {
  clean: true,
  dts: false,
  hash: false,
  sourcemap: "hidden",
  treeshake: true,
} as const;

export default defineConfig([
  {
    ...shared,
    name: "main",
    entry: { main: "src/main/main.ts" },
    outDir: "dist/main",
    format: "esm",
    platform: "node",
    target: "node24",
    outExtensions: () => ({ js: ".mjs" }),
    outputOptions: { chunkFileNames: "chunks/[name].mjs" },
    inputOptions: {
      resolve: { conditionNames: ["source", "import", "node", "default"] },
    },
    deps: { alwaysBundle: [/.*/], neverBundle: ["electron"] },
  },
  {
    ...shared,
    name: "preload",
    entry: { preload: "src/preload/preload.ts" },
    outDir: "dist/preload",
    format: "cjs",
    platform: "node",
    target: "node24",
    outExtensions: () => ({ js: ".cjs" }),
    deps: { alwaysBundle: [/.*/], neverBundle: ["electron"] },
  },
]);
