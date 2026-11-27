import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    host: "src/entry.ts",
    watchdog: "src/watchdog.ts",
    "pty-process": "src/pty-process.ts",
    "test-agents": "src/test-agents.ts",
  },
  format: "esm",
  platform: "node",
  target: "node24",
  outDir: "dist",
  outExtensions: () => ({ js: ".mjs" }),
  clean: true,
  hash: false,
  dts: false,
  minify: true,
  sourcemap: "hidden",
  treeshake: true,
  inputOptions: {
    resolve: { conditionNames: ["source"] },
  },
  outputOptions: { keepNames: true },
  deps: {
    alwaysBundle: [/.*/],
    neverBundle: [
      "@parcel/watcher",
      "@vscode/ripgrep",
      "better-sqlite3",
      "electron",
      "koffi",
      "node-pty",
      "pg",
      /^@nestjs\/microservices/,
      /^@nestjs\/websockets/,
      /^@nestjs\/platform-express/,
      /^class-transformer/,
      /^class-validator/,
    ],
  },
});
