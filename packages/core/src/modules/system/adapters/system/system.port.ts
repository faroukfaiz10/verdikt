export const SYSTEM_PORT = Symbol("SYSTEM_PORT");

export interface SystemProcess {
  pid: number;
  platform: string;
  startedAt: string;
}

export interface SystemPort {
  describeProcess(): SystemProcess;
  elapsedMs(): number;
}
