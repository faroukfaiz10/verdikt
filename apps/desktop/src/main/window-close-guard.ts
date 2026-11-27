import type { QuitDecision } from "@repo/sdk/electron-bridge";

export type ClosingWindow = {
  on(
    event: "close",
    listener: (event: { preventDefault(): void }) => void,
  ): unknown;
  close(): void;
  isDestroyed(): boolean;
};

export type CloseGuardOptions = {
  ask(): Promise<QuitDecision>;
  isQuitting(): boolean;
};

export function askBeforeClose(
  window: ClosingWindow,
  options: CloseGuardOptions,
): void {
  let asking = false;
  let confirmed = false;
  window.on("close", (event) => {
    if (confirmed || options.isQuitting()) {
      return;
    }
    event.preventDefault();
    if (asking) {
      return;
    }
    asking = true;
    void options.ask().then((decision) => {
      asking = false;
      if (decision === "keep" || window.isDestroyed()) {
        return;
      }
      confirmed = true;
      window.close();
    });
  });
}
