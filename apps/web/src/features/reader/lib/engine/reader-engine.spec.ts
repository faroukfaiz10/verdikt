import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type { EngineRequest } from "~/features/reader/lib/engine/engine-protocol";

const workers: FakeWorker[] = [];

class FakeWorker extends EventTarget {
  public readonly url: string;
  public readonly options: WorkerOptions | undefined;
  public terminated = false;
  public readonly received: EngineRequest[] = [];
  private readonly handle = createEngineHandler();

  public constructor(url: URL, options?: WorkerOptions) {
    super();
    this.url = url.pathname;
    this.options = options;
    workers.push(this);
  }

  public postMessage(request: EngineRequest): void {
    this.received.push(request);
    void this.handle(request).then((reply) => {
      this.dispatchEvent(new MessageEvent("message", { data: reply.response }));
    });
  }

  public terminate(): void {
    this.terminated = true;
  }
}

async function freshEngine() {
  vi.resetModules();
  return import("~/features/reader/lib/engine/reader-engine");
}

beforeEach(() => {
  workers.length = 0;
  vi.stubGlobal("Worker", FakeWorker);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("creates no worker before the first need", async () => {
  const { readerEngine } = await freshEngine();
  readerEngine();
  expect(workers).toHaveLength(0);
});

it("runs one module worker for the whole page", async () => {
  const { readerEngine } = await freshEngine();
  await readerEngine().parse({ fingerprint: "a@1", text: "# A", folder: "" });
  await readerEngine().parse({ fingerprint: "b@1", text: "# B", folder: "" });
  expect(workers).toHaveLength(1);
  expect(workers[0]?.url).toMatch(/reader-engine\.wasm-worker\.ts$/);
  expect(workers[0]?.options).toEqual({ type: "module" });
  expect(
    workers[0]?.received.map((request) =>
      request.kind === "parse" ? request.fingerprint : null,
    ),
  ).toEqual(["a@1", "b@1"]);
});

it("warms the worker ahead of the first document, and only once", async () => {
  const { readerEngine, warmReaderEngine } = await freshEngine();
  warmReaderEngine();
  warmReaderEngine();
  await readerEngine().parse({ fingerprint: "a@1", text: "# A", folder: "" });
  expect(workers).toHaveLength(1);
});

it("creates a new worker after an error", async () => {
  const { readerEngine, warmReaderEngine } = await freshEngine();
  warmReaderEngine();
  const [first] = workers;
  first?.dispatchEvent(new Event("error"));
  expect(first?.terminated).toBe(true);
  const document = await readerEngine().parse({
    fingerprint: "a@1",
    text: "# A",
    folder: "",
  });
  expect(document.blocks).toHaveLength(1);
  expect(workers).toHaveLength(2);
});

it("treats a message it cannot read as a dead worker", async () => {
  const { warmReaderEngine, readerEngine } = await freshEngine();
  warmReaderEngine();
  workers[0]?.dispatchEvent(new Event("messageerror"));
  await readerEngine().parse({ fingerprint: "a@1", text: "# A", folder: "" });
  expect(workers).toHaveLength(2);
});
