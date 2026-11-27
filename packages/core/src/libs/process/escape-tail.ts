export const ESCAPE_TAIL_MAX_CHARS = 4096;

const ESC = 0x1b;
const BEL = 0x07;
const STRING_TERMINATOR = 0x9c;
const INTERMEDIATES = { first: 0x20, last: 0x2f };
const FINALS = { first: 0x40, last: 0x7e };

const C1_CSI = 0x9b;
const C1_STRINGS = new Set([0x90, 0x98, 0x9d, 0x9e, 0x9f]);
const ESC_CSI = "[";
const ESC_STRINGS = new Set(["]", "P", "X", "^", "_"]);

type Opening = { start: number } & (
  | { kind: "csi" | "string"; body: number }
  | { kind: "escape" }
);

function isIntroducer(code: number): boolean {
  return code === ESC || code === C1_CSI || C1_STRINGS.has(code);
}

function lastIntroducer(text: string, before: number): number {
  for (let index = before - 1; index >= 0; index -= 1) {
    if (isIntroducer(text.charCodeAt(index))) {
      return index;
    }
  }
  return -1;
}

function openingAt(text: string, start: number): Opening {
  const code = text.charCodeAt(start);
  if (code === C1_CSI) {
    return { start, kind: "csi", body: start + 1 };
  }
  if (code !== ESC) {
    return { start, kind: "string", body: start + 1 };
  }
  const next = text.charAt(start + 1);
  if (next === ESC_CSI) {
    return { start, kind: "csi", body: start + 2 };
  }
  if (ESC_STRINGS.has(next)) {
    return { start, kind: "string", body: start + 2 };
  }
  return { start, kind: "escape" };
}

function inRange(
  code: number,
  { first, last }: { first: number; last: number },
): boolean {
  return code >= first && code <= last;
}

function isComplete(text: string, opening: Opening): boolean {
  if (opening.kind === "escape") {
    let index = opening.start + 1;
    while (
      index < text.length &&
      inRange(text.charCodeAt(index), INTERMEDIATES)
    ) {
      index += 1;
    }
    return index < text.length;
  }
  for (let index = opening.body; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    const ends =
      opening.kind === "csi"
        ? inRange(code, FINALS)
        : code === BEL || code === STRING_TERMINATOR;
    if (ends) {
      return true;
    }
  }
  return false;
}

function openStringBefore(text: string, escape: number): number {
  const start = lastIntroducer(text, escape);
  if (start === -1) {
    return escape;
  }
  const opening = openingAt(text, start);
  if (opening.kind !== "string") {
    return escape;
  }
  const payload = text.slice(0, escape);
  return isComplete(payload, opening) ? escape : start;
}

function bounded(text: string, start: number): string {
  const tail = text.slice(start);
  if (tail.length <= ESCAPE_TAIL_MAX_CHARS) {
    return tail;
  }
  const opening = openingAt(text, start);
  if (opening.kind === "escape") {
    return tail.slice(0, 1);
  }
  const terminatorStart = text.endsWith("\u001B") ? "\u001B" : "";
  return `${text.slice(start, opening.body)}${terminatorStart}`;
}

export function escapeTail(text: string): string {
  const last = lastIntroducer(text, text.length);
  if (last === -1) {
    return "";
  }
  if (last === text.length - 1 && text.charCodeAt(last) === ESC) {
    return bounded(text, openStringBefore(text, last));
  }
  return isComplete(text, openingAt(text, last)) ? "" : bounded(text, last);
}
