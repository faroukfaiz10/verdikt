import { readFile, rm } from "node:fs/promises";

const POLL_MS = 20;
const request = process.env.VERDIKT_E2E_HOST_WRITE_REQUEST;
const inHost = process.env.VERDIKT_DB_PATH !== undefined;

async function writeRequested(path: string): Promise<void> {
  const bytes = await readFile(path).catch(() => null);
  if (bytes === null) {
    return;
  }
  await rm(path);
  process.stdout.write(bytes);
}

function poll(path: string): void {
  void writeRequested(path).finally(() => {
    setTimeout(poll, POLL_MS, path);
  });
}

if (process.type === "utility" && inHost && request !== undefined) {
  poll(request);
}
