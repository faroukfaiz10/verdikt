import { runWatchdog } from "@repo/core/modules/process/watchdog/watchdog.runner";

const IGNORED_SIGNALS = ["SIGHUP", "SIGINT", "SIGTERM"] as const;

for (const signal of IGNORED_SIGNALS) {
  process.on(signal, () => {});
}
process.on("uncaughtException", (error) => {
  log(`crashed: ${error.stack ?? error.message}`);
  process.exit(1);
});

runWatchdog({
  input: process.stdin,
  readParentPid: () => process.ppid,
  selfPid: () => process.pid,
  log,
  exit: (code) => process.exit(code),
});

function log(message: string): void {
  process.stderr.write(
    `${new Date().toISOString()} watchdog ${String(process.pid)}: ${message}\n`,
  );
}
