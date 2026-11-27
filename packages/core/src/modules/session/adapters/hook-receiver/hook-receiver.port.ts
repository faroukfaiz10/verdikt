export const HOOK_RECEIVER_PORT = Symbol("HOOK_RECEIVER_PORT");

export interface HookReport {
  token: string;
  n: number;
  event: string;
  body: unknown;
  bytes: number;
}

export type OnHookReport = (report: HookReport) => void;

export interface HookReceiverPort {
  listen(onReport: OnHookReport): Promise<string>;
  admit(token: string): void;
  revoke(token: string): void;
  close(): Promise<void>;
}
