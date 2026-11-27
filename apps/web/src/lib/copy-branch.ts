import { notify } from "~/lib/notify";

export async function copyBranch(branch: string): Promise<void> {
  const copied = await navigator.clipboard.writeText(branch).then(
    () => true,
    () => false,
  );
  notify(copied ? "TASK.BRANCH_COPIED" : "TASK.BRANCH_NOT_COPIED");
}
