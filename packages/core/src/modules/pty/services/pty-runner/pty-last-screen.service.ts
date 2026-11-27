import type { PtyScreen } from "@repo/core/modules/pty/adapters/pty-screen/pty-screen.port";

export class PtyLastScreen {
  private readonly handed = Promise.withResolvers<void>();
  private started = false;
  private done = false;
  private disposeWhenDone = false;

  public constructor(
    private readonly screen: PtyScreen,
    private readonly keep: (screen: string) => void,
  ) {}

  public get handedOver(): Promise<void> {
    return this.handed.promise;
  }

  public capture(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.screen.write("", () => {
      try {
        this.keep(this.screen.last());
      } finally {
        this.done = true;
        if (this.disposeWhenDone) {
          this.screen.dispose();
        }
        this.handed.resolve();
      }
    });
  }

  public dispose(): void {
    if (this.done) {
      this.screen.dispose();
    } else {
      this.disposeWhenDone = true;
    }
  }
}
