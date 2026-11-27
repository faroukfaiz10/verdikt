import { join } from "node:path";

import {
  countedOf,
  filesOf,
  type LineCounts,
  type StatusFile,
  statsOf,
} from "@repo/core/modules/git/adapters/git/git-uncommitted.mapper";
import type {
  GitUncommitted,
  GitUncommittedInput,
} from "@repo/core/modules/git/adapters/git/git.port";
import { UntrackedLinesClient } from "@repo/core/modules/git/adapters/git/untracked-lines.client";
import type { RunOutput } from "@repo/core/modules/process/process.service";

export interface GitReadInvocation {
  git: string;
  args: string[];
  cwd: string;
}

export interface GitReadOptions {
  timeoutMs: number;
  maxBytes: number;
  overrides: string[];
}

export interface GitUncommittedReads {
  filters(
    invocation: GitReadInvocation,
    timeoutMs: number,
  ): Promise<string[] | "timed-out" | null>;
  read(
    invocation: GitReadInvocation,
    options: GitReadOptions,
  ): Promise<RunOutput>;
}

const DEFAULT_TIMEOUT_MS = 5000;
const MAX_BYTES = 8 * 1024 * 1024;
const LISTED_FILES = 200;

const STATUS_ARGS = [
  "status",
  "--porcelain=v2",
  "-z",
  "--no-renames",
  "--untracked-files=all",
  "--ignore-submodules=none",
];

const DIFF_ARGS = [
  "diff",
  "--numstat",
  "-z",
  "--no-renames",
  "--no-ext-diff",
  "--no-textconv",
  "HEAD",
];

interface UntrackedCounting {
  worktree: string;
  files: readonly StatusFile[];
  ms: number;
}

const decoder = new TextDecoder();
const TIMED_OUT: GitUncommitted = { kind: "timed-out" };

function printed(ran: RunOutput | null): string | null {
  return ran?.exit.code === 0 && !ran.truncated && !ran.timedOut
    ? decoder.decode(ran.output)
    : null;
}

export class GitUncommittedClient {
  private readonly lines = new UntrackedLinesClient();

  public constructor(private readonly reads: GitUncommittedReads) {}

  public async list({
    git,
    worktree,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: GitUncommittedInput): Promise<GitUncommitted> {
    const deadline = Date.now() + timeoutMs;
    const left = (): number => deadline - Date.now();
    const at = (args: string[]): GitReadInvocation => ({
      git,
      args,
      cwd: worktree,
    });
    const overrides = await this.reads.filters(at([]), timeoutMs);
    if (overrides === null || overrides === "timed-out") {
      return { kind: overrides ?? "unreadable" };
    }
    const options = { maxBytes: MAX_BYTES, overrides };
    if (left() <= 0) {
      return TIMED_OUT;
    }
    const status = await this.reads.read(at(STATUS_ARGS), {
      ...options,
      timeoutMs: left(),
    });
    const statusPrinted = printed(status);
    const files = statusPrinted === null ? null : filesOf(statusPrinted);
    if (files === null) {
      return status.timedOut ? TIMED_OUT : { kind: "unreadable" };
    }
    const listed = files.slice(0, LISTED_FILES);
    let stats: Map<string, LineCounts> | null = null;
    if (listed.some((file) => file.status !== "untracked")) {
      if (left() <= 0) {
        return TIMED_OUT;
      }
      const diff = await this.reads.read(at(DIFF_ARGS), {
        ...options,
        timeoutMs: left(),
      });
      if (diff.timedOut) {
        return TIMED_OUT;
      }
      const diffPrinted = printed(diff);
      stats = diffPrinted === null ? null : statsOf(diffPrinted);
    }
    const counted = await this.counted({
      worktree,
      files: listed,
      ms: left(),
    });
    return {
      kind: "listed",
      files: listed.map((file, index) =>
        countedOf({ file, stats, lines: counted[index] ?? null }),
      ),
      total: files.length,
    };
  }

  private async counted({
    worktree,
    files,
    ms,
  }: UntrackedCounting): Promise<(number | null)[]> {
    const untracked = files.map((file) => file.status === "untracked");
    if (ms <= 0 || !untracked.includes(true)) {
      return files.map(() => null);
    }
    let timer: NodeJS.Timeout | undefined;
    const spent = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        resolve(null);
      }, ms);
    });
    try {
      return await Promise.all(
        files.map((file, index) =>
          untracked[index] === true
            ? Promise.race([this.lines.count(join(worktree, file.path)), spent])
            : Promise.resolve(null),
        ),
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
