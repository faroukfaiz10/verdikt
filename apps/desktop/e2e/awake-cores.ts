import { Worker } from "node:worker_threads";

const SPIN = "for (;;) {}";

export async function withCoresAwake<Result>(
  measure: () => Promise<Result>,
): Promise<Result> {
  const spinner = new Worker(SPIN, { eval: true });
  try {
    return await measure();
  } finally {
    await spinner.terminate();
  }
}
