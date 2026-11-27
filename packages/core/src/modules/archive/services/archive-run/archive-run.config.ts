export interface ArchiveRunTimings {
  teardownMs: number;
}

export const DEFAULT_ARCHIVE_RUN_TIMINGS: ArchiveRunTimings = {
  teardownMs: 120_000,
};

export const ARCHIVE_RUN_TIMINGS = Symbol("ARCHIVE_RUN_TIMINGS");
