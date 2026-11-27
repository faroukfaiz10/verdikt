import { spawnSync } from "node:child_process";

import { composeArgs, forgetPorts, resolveWorktreeSlot } from "./worktree.mts";

const slot = await resolveWorktreeSlot();
if (slot.isMainCheckout) {
  console.error(
    "worktree:down tears down a linked worktree's stack; in the main checkout run `docker compose down -v` yourself.",
  );
  process.exit(1);
}
const result = spawnSync(
  "docker",
  composeArgs(slot, ["down", "--volumes", "--remove-orphans"]),
  { stdio: "inherit" },
);
forgetPorts();
console.log(`worktree "${slot.slug}": stack ${slot.composeProject} removed`);
process.exit(result.status ?? 1);
