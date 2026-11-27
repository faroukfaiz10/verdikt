import {
  PTY_STATUS_REPORTS,
  type PtyStatusReport,
} from "@repo/core/modules/pty/adapters/pty-runtime/pty-runtime.port";
import type { Pty } from "@repo/core/modules/pty/adapters/pty/pty.port";

const ESCAPE = "\u001B";
const BELL = "\u0007";
const OPENING = `${ESCAPE}]7501;`;
const PROBE = "?";
const STATE_FIELD = "state=";
const SUBAGENT_FIELD = "id=";
const UNFINISHED_MAX_CHARS = 65_536;

const STATE_NEVER_READ = "error";
const KINDS = "permission,question,auth";

const PROBE_ANSWER = `${OPENING}?:states=${[...PTY_STATUS_REPORTS, STATE_NEVER_READ].join(",")}:kinds=${KINDS}${ESCAPE}\\`;

export interface StatusReading {
  probed: boolean;
  reports: PtyStatusReport[];
}

interface Sequence {
  body: string | null;
  next: number;
}

function reportOf(body: string): PtyStatusReport | null {
  const fields = body.split(":");
  if (fields.some((field) => field.startsWith(SUBAGENT_FIELD))) {
    return null;
  }
  const state = fields
    .find((field) => field.startsWith(STATE_FIELD))
    ?.slice(STATE_FIELD.length);
  return PTY_STATUS_REPORTS.find((known) => known === state) ?? null;
}

function openingCutAt(text: string): number {
  for (let kept = OPENING.length - 1; kept > 0; kept -= 1) {
    if (text.endsWith(OPENING.slice(0, kept))) {
      return text.length - kept;
    }
  }
  return text.length;
}

function sequenceAt(text: string, start: number): Sequence | null {
  const from = start + OPENING.length;
  const bell = text.indexOf(BELL, from);
  const escape = text.indexOf(ESCAPE, from);
  if (bell !== -1 && (escape === -1 || bell < escape)) {
    return { body: text.slice(from, bell), next: bell + 1 };
  }
  if (escape === -1 || escape === text.length - 1) {
    return null;
  }
  return text[escape + 1] === "\\"
    ? { body: text.slice(from, escape), next: escape + 2 }
    : { body: null, next: escape };
}

export class PtyStatusReader {
  private unfinished = "";

  public read(chunk: string): StatusReading {
    const text = this.unfinished === "" ? chunk : `${this.unfinished}${chunk}`;
    this.unfinished = "";
    const reading: StatusReading = { probed: false, reports: [] };
    let at = text.indexOf(OPENING);
    while (at !== -1) {
      const sequence = sequenceAt(text, at);
      if (sequence === null) {
        this.keep(text.slice(at));
        return reading;
      }
      if (sequence.body === PROBE) {
        reading.probed = true;
      } else if (sequence.body !== null) {
        const report = reportOf(sequence.body);
        if (report !== null) {
          reading.reports.push(report);
        }
      }
      at = text.indexOf(OPENING, sequence.next);
    }
    this.keep(text.slice(openingCutAt(text)));
    return reading;
  }

  private keep(unfinished: string): void {
    this.unfinished =
      unfinished.length > UNFINISHED_MAX_CHARS ? "" : unfinished;
  }
}

export class PtyStatusFollower {
  private readonly reader = new PtyStatusReader();

  public constructor(
    private readonly pty: Pick<Pty, "write">,
    private readonly onReport: (report: PtyStatusReport) => void,
  ) {}

  public follow(chunk: string): void {
    const { probed, reports } = this.reader.read(chunk);
    if (probed) {
      this.pty.write(PROBE_ANSWER);
    }
    for (const report of reports) {
      this.onReport(report);
    }
  }
}
