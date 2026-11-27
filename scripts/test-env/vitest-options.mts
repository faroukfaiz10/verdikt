import { fileURLToPath } from "node:url";

interface IsolatedVitest {
  pool: "forks";
  setupFiles: string[];
}

const SETUP = fileURLToPath(new URL("vitest-setup.mts", import.meta.url));

export function isolatedVitest(
  setupFiles: readonly string[] = [],
): IsolatedVitest {
  return { pool: "forks", setupFiles: [SETUP, ...setupFiles] };
}
