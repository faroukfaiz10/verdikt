import { build } from "cn/build";

export const cnTablesOptions = {
  content: ["src/**/*.{ts,tsx}"],
  out: "src/config/cn-tables.gen.ts",
  css: false,
} as const;

if (import.meta.main) {
  await build(cnTablesOptions);
}
