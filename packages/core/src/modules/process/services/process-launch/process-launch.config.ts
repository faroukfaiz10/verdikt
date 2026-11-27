export const OUTPUT_LIMIT_BYTES = 256 * 1024;

export const DEFAULT_PROCESS_TIMINGS = {
  scanMs: 250,
  hangupMs: 1500,
  graceMs: 5000,
  shutdownGraceMs: 2000,
  cleanupGraceMs: 3000,
  killWaitMs: 500,
  pollMs: 100,
  watchdogRestartMs: 1000,
};

export const PROCESS_TIMINGS = Symbol("PROCESS_TIMINGS");

export const BOOT_TIME_TOLERANCE_SECONDS = 60;
