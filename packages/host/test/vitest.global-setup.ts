import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

export function setup(): void {
  if (process.env.TURBO_HASH !== undefined) return;
  execFileSync(
    "pnpm",
    [
      "exec",
      "turbo",
      "run",
      "build",
      "--filter=@repo/host^...",
      "--output-logs=errors-only",
    ],
    { cwd: repoRoot, stdio: "inherit" },
  );
}
