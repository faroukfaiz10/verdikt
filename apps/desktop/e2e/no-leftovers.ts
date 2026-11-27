import { killLeftovers } from "./launched-processes.js";

export default async function noLeftovers(): Promise<void> {
  const leftovers = await killLeftovers();
  if (leftovers.length > 0) {
    throw new Error(
      `the desktop e2e suite left ${leftovers.length} process(es) running, now killed:\n${leftovers.map((entry) => `${entry.pid} ${entry.command}`).join("\n")}`,
    );
  }
}
