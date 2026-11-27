import { createEngineClient } from "~/features/reader/lib/engine/engine-client";
import type {
  EngineClient,
  EngineResponse,
  EngineTransport,
} from "~/features/reader/lib/engine/engine-protocol";

let engine: EngineClient | null = null;

function openWorker(): EngineTransport {
  const worker = new Worker(
    new URL("./reader-engine.wasm-worker.ts", import.meta.url),
    { type: "module" },
  );
  return {
    send: (request) => {
      worker.postMessage(request, { transfer: [] });
    },
    onResponse: (listener) => {
      worker.addEventListener(
        "message",
        (event: MessageEvent<EngineResponse>) => {
          listener(event.data);
        },
      );
    },
    onFailure: (listener) => {
      worker.addEventListener("error", () => {
        listener();
      });
      worker.addEventListener("messageerror", () => {
        listener();
      });
    },
    close: () => {
      worker.terminate();
    },
  };
}

export function readerEngine(): EngineClient {
  engine ??= createEngineClient(openWorker);
  return engine;
}

export function warmReaderEngine(): void {
  readerEngine().warm();
}
