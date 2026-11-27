import type { EngineRequest } from "~/features/reader/lib/engine/engine-protocol";

const handler = import("~/features/reader/lib/engine/engine-handler").then(
  (engine) => engine.createEngineHandler(),
);

void handler.catch((error: unknown) => {
  self.reportError(error);
});

self.addEventListener("message", (event: MessageEvent<EngineRequest>) => {
  const { id } = event.data;
  void handler
    .then((handle) => handle(event.data))
    .then((reply) => {
      self.postMessage(reply.response, { transfer: reply.transfer });
    })
    .catch(() => {
      self.postMessage({ id, kind: "failed" }, { transfer: [] });
    });
});
