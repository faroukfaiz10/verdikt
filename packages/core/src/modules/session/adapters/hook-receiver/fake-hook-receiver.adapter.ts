import type {
  HookReceiverPort,
  OnHookReport,
} from "@repo/core/modules/session/adapters/hook-receiver/hook-receiver.port";

const FAKE_URL = "http://127.0.0.1:1";

export interface FakeHookDelivery {
  token: string;
  event: string;
  body: unknown;
}

export class FakeHookReceiverAdapter implements HookReceiverPort {
  private readonly numbers = new Map<string, number>();
  private onReport: OnHookReport | null = null;

  public listens = 0;

  public listen(onReport: OnHookReport): Promise<string> {
    if (this.onReport === null) {
      this.listens += 1;
      this.onReport = onReport;
    }
    return Promise.resolve(FAKE_URL);
  }

  public admit(token: string): void {
    this.numbers.set(token, 0);
  }

  public revoke(token: string): void {
    this.numbers.delete(token);
  }

  public close(): Promise<void> {
    this.onReport = null;
    return Promise.resolve();
  }

  public admitted(): string[] {
    return [...this.numbers.keys()];
  }

  public deliver({ token, event, body }: FakeHookDelivery): boolean {
    const last = this.numbers.get(token);
    if (last === undefined || this.onReport === null) {
      return false;
    }
    const n = last + 1;
    this.numbers.set(token, n);
    const bytes =
      body === undefined ? 0 : Buffer.byteLength(JSON.stringify(body));
    this.onReport({ token, n, event, body, bytes });
    return true;
  }
}
