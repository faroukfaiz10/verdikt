export interface StatusReportTimings {
  interruptedMs: number;
  repliedMs: number;
}

export const DEFAULT_STATUS_REPORT_TIMINGS: StatusReportTimings = {
  interruptedMs: 400,
  repliedMs: 2000,
};

export const STATUS_REPORT_TIMINGS = Symbol("STATUS_REPORT_TIMINGS");
