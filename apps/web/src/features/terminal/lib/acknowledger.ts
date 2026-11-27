import type { TerminalHandle } from "@repo/sdk/terminal-channel";

type ParsingTerminal = {
  write(data: string, callback?: () => void): void;
};

export class Acknowledger {
  private written = 0;
  private acknowledged = 0;
  private inFlight = false;
  private epoch = 0;

  public constructor(
    private readonly handle: Pick<TerminalHandle, "acknowledge">,
  ) {}

  public write(terminal: ParsingTerminal, text: string): void {
    terminal.write(text);
    this.written += text.length;
    if (!this.inFlight) {
      this.schedule(terminal);
    }
  }

  public restart(): void {
    this.epoch += 1;
    this.written = 0;
    this.acknowledged = 0;
    this.inFlight = false;
  }

  private schedule(terminal: ParsingTerminal): void {
    this.inFlight = true;
    const target = this.written;
    const epoch = this.epoch;
    terminal.write("", () => {
      if (epoch !== this.epoch) {
        return;
      }
      this.handle.acknowledge(target - this.acknowledged);
      this.acknowledged = target;
      this.inFlight = false;
      if (this.written > this.acknowledged) {
        this.schedule(terminal);
      }
    });
  }
}
