import { spawn } from "node:child_process";

import { superviseChild } from "./supervise.mts";
import { resolveWorktreeSlot, worktreeEnv } from "./worktree.mts";

const [command, ...args] = process.argv.slice(2);
if (command === undefined) {
  console.error(
    "usage: tsx scripts/dev/with-worktree-env.mts <command> [args...]",
  );
  process.exit(2);
}

const slot = await resolveWorktreeSlot();
const extra = worktreeEnv(slot);
if (!slot.isMainCheckout) {
  console.log(
    `worktree "${slot.slug}": web on :${slot.webPort}, e2e preview on :${slot.e2ePort}, desktop data in ${slot.userDataDir}`,
  );
}

const child = spawn(command, args, {
  env: { ...process.env, ...extra },
  stdio: "inherit",
});
superviseChild(child);
