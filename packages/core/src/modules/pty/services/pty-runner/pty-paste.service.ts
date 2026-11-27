import type { PtyPasteOutcome } from "@repo/core/modules/pty/adapters/pty-runtime/pty-runtime.port";
import type { Pty } from "@repo/core/modules/pty/adapters/pty/pty.port";

export const PASTE_UNFINISHED_MAX_CHARS = 256;

const BRACKETED_PASTE_MODE = 2004;
const ESCAPE = "\u001B";
const C1_CSI = "\u009B";
const ESC_CSI = "[";
const FULL_RESET = "c";
const PRIVATE_MARKER = "?";
const PARAMETER_SEPARATOR = ";";
const SOFT_RESET = { intermediates: "!", final: "p" };
const SET_FINAL = "h";
const RESET_FINAL = "l";
const PARAMETERS = { first: 0x30, last: 0x3f };
const INTERMEDIATES = { first: 0x20, last: 0x2f };
const FINALS = { first: 0x40, last: 0x7e };
const FRAME_OPEN = `${ESCAPE}[200~`;
const FRAME_CLOSE = `${ESCAPE}[201~`;
const LINE_ENDS = /\r\n?/gu;

type ModeChange = boolean | null;

interface CharRange {
  first: number;
  last: number;
}

interface ControlSequence {
  parameters: string;
  intermediates: string;
  final: string;
}

interface Reading {
  change: ModeChange;
  next: number | null;
}

function skipped(
  text: string,
  { from, range }: { from: number; range: CharRange },
): number {
  let index = from;
  while (
    index < text.length &&
    text.charCodeAt(index) >= range.first &&
    text.charCodeAt(index) <= range.last
  ) {
    index += 1;
  }
  return index;
}

function namesTheMode(parameters: string): boolean {
  return parameters
    .slice(PRIVATE_MARKER.length)
    .split(PARAMETER_SEPARATOR)
    .some((parameter) => Number(parameter) === BRACKETED_PASTE_MODE);
}

function modeChangeOf({
  parameters,
  intermediates,
  final,
}: ControlSequence): ModeChange {
  if (
    intermediates === SOFT_RESET.intermediates &&
    final === SOFT_RESET.final
  ) {
    return false;
  }
  if (
    intermediates !== "" ||
    (final !== SET_FINAL && final !== RESET_FINAL) ||
    !parameters.startsWith(PRIVATE_MARKER) ||
    !namesTheMode(parameters)
  ) {
    return null;
  }
  return final === SET_FINAL;
}

function controlSequenceAt(text: string, body: number): Reading {
  const parametersEnd = skipped(text, { from: body, range: PARAMETERS });
  const finalAt = skipped(text, {
    from: parametersEnd,
    range: INTERMEDIATES,
  });
  if (finalAt === text.length) {
    return { change: null, next: null };
  }
  const final = text.charCodeAt(finalAt);
  if (final < FINALS.first || final > FINALS.last) {
    return { change: null, next: finalAt };
  }
  return {
    change: modeChangeOf({
      parameters: text.slice(body, parametersEnd),
      intermediates: text.slice(parametersEnd, finalAt),
      final: text.charAt(finalAt),
    }),
    next: finalAt + 1,
  };
}

function readingAt(text: string, at: number): Reading {
  if (text.charAt(at) === C1_CSI) {
    return controlSequenceAt(text, at + 1);
  }
  const next = text.charAt(at + 1);
  if (next === "") {
    return { change: null, next: null };
  }
  if (next === ESC_CSI) {
    return controlSequenceAt(text, at + 2);
  }
  return { change: next === FULL_RESET ? false : null, next: at + 1 };
}

function introducerFrom(text: string, from: number): number {
  const escape = text.indexOf(ESCAPE, from);
  const c1 = text.indexOf(C1_CSI, from);
  if (escape === -1 || c1 === -1) {
    return Math.max(escape, c1);
  }
  return Math.min(escape, c1);
}

export class PtyPaste {
  private bracketed = false;
  private unfinished = "";

  public constructor(private readonly pty: Pick<Pty, "write">) {}

  public follow(chunk: string): void {
    const text = `${this.unfinished}${chunk}`;
    this.unfinished = "";
    let at = introducerFrom(text, 0);
    while (at !== -1) {
      const { change, next } = readingAt(text, at);
      if (next === null) {
        this.keep(text.slice(at));
        return;
      }
      if (change !== null) {
        this.bracketed = change;
      }
      at = introducerFrom(text, next);
    }
  }

  public paste(text: string): Exclude<PtyPasteOutcome, "gone"> {
    if (!this.bracketed) {
      return "not-bracketed";
    }
    if (text.includes(ESCAPE) || text.includes(C1_CSI)) {
      return "unsafe";
    }
    this.pty.write(
      `${FRAME_OPEN}${text.replaceAll(LINE_ENDS, "\n")}${FRAME_CLOSE}`,
    );
    return "pasted";
  }

  private keep(unfinished: string): void {
    this.unfinished =
      unfinished.length > PASTE_UNFINISHED_MAX_CHARS ? "" : unfinished;
  }
}
