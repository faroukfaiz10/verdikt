export interface Frontmatter {
  fields: ReadonlyMap<string, string>;
  body: string;
}

type Chomping = "clip" | "strip" | "keep";

interface Block {
  style: "literal" | "folded";
  chomping: Chomping;
}

interface Read {
  value: string | null;
  next: number;
}

interface Cursor {
  lines: readonly string[];
  start: number;
}

const FENCE = "---";
const KEY_LINE = /^([A-Za-z0-9_][\w.-]*)[ \t]*:(?:[ \t]+(.*))?$/u;
const BLOCK_HEADER = /^([|>])([+-]?)[ \t]*(?:#.*)?$/u;
const UNREADABLE_START = /^[[{&*!%@`,\]}]|^-(?:\s|$)|^\?(?:\s|$)/u;
const DOUBLE_ESCAPES: Readonly<Record<string, string>> = {
  n: "\n",
  t: "\t",
  r: "\r",
  "0": "\0",
  '"': '"',
  "\\": "\\",
  "/": "/",
  " ": " ",
};

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}

function withoutComment(value: string): string {
  const comment = /(?:^|\s)#/u.exec(value);
  return (comment === null ? value : value.slice(0, comment.index)).trimEnd();
}

function singleQuoted(value: string): string | null {
  const match = /^'((?:[^']|'')*)'[ \t]*(?:#.*)?$/u.exec(value);
  return match === null ? null : (match[1] ?? "").replaceAll("''", "'");
}

function doubleQuoted(value: string): string | null {
  const match = /^"((?:[^"\\]|\\.)*)"[ \t]*(?:#.*)?$/u.exec(value);
  if (match === null) {
    return null;
  }
  const inside = match[1] ?? "";
  const codes = [...inside.matchAll(/\\(.)/gu)].map(
    (escape) => escape[1] ?? "",
  );
  if (codes.some((code) => DOUBLE_ESCAPES[code] === undefined)) {
    return null;
  }
  return inside.replaceAll(
    /\\(.)/gu,
    (_all, code: string) => DOUBLE_ESCAPES[code] ?? "",
  );
}

function skipIndented(lines: readonly string[], start: number): number {
  let next = start;
  while (
    next < lines.length &&
    (isBlank(lines[next] ?? "") || indentOf(lines[next] ?? "") > 0)
  ) {
    next += 1;
  }
  return next;
}

function chompingOf(sign: string): Chomping {
  if (sign === "-") {
    return "strip";
  }
  return sign === "+" ? "keep" : "clip";
}

function foldedLines(lines: readonly string[]): string {
  let text = "";
  let pendingBreaks = 0;
  for (const line of lines) {
    if (line === "") {
      pendingBreaks += 1;
      continue;
    }
    if (text !== "") {
      text += pendingBreaks === 0 ? " " : "\n".repeat(pendingBreaks);
    }
    pendingBreaks = 0;
    text += line;
  }
  return text;
}

function chomped(
  content: string,
  { trailing, chomping }: { trailing: number; chomping: Chomping },
): string {
  if (content === "" || chomping === "strip") {
    return content;
  }
  return chomping === "keep"
    ? `${content}\n${"\n".repeat(trailing)}`
    : `${content}\n`;
}

function readBlock({ lines, start }: Cursor, block: Block): Read {
  const next = skipIndented(lines, start);
  const taken = lines.slice(start, next);
  const indent = Math.min(
    ...taken.filter((line) => !isBlank(line)).map(indentOf),
  );
  const unindented = taken.map((line) =>
    isBlank(line) ? "" : line.slice(Number.isFinite(indent) ? indent : 0),
  );
  let trailing = 0;
  while (unindented.at(-1 - trailing) === "") {
    trailing += 1;
  }
  const content = unindented.slice(0, unindented.length - trailing);
  const joined =
    block.style === "literal" ? content.join("\n") : foldedLines(content);
  return {
    value: chomped(joined, { trailing, chomping: block.chomping }),
    next,
  };
}

function readPlain({ lines, start }: Cursor, first: string): Read {
  const parts = [withoutComment(first)];
  let next = start;
  while (next < lines.length) {
    const line = lines[next] ?? "";
    if (!isBlank(line) && indentOf(line) === 0) {
      break;
    }
    parts.push(isBlank(line) ? "" : withoutComment(line.trim()));
    next += 1;
  }
  while (parts.at(-1) === "") {
    parts.pop();
  }
  return { value: foldedLines(parts), next };
}

function readValue(at: Cursor, raw: string): Read {
  const { lines, start } = at;
  const value = raw.trim();
  if (value === "" || value.startsWith("#")) {
    return { value: null, next: skipIndented(lines, start) };
  }
  const header = BLOCK_HEADER.exec(value);
  if (header !== null) {
    return readBlock(at, {
      style: header[1] === "|" ? "literal" : "folded",
      chomping: chompingOf(header[2] ?? ""),
    });
  }
  const next = skipIndented(lines, start);
  if (value.startsWith("'")) {
    return { value: singleQuoted(value), next };
  }
  if (value.startsWith('"')) {
    return { value: doubleQuoted(value), next };
  }
  if (UNREADABLE_START.test(value)) {
    return { value: null, next };
  }
  return readPlain(at, value);
}

function fieldsOf(lines: readonly string[]): Map<string, string> {
  const fields = new Map<string, string>();
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    const key = KEY_LINE.exec(line);
    if (key === null) {
      index = skipIndented(lines, index + 1);
      continue;
    }
    const read = readValue({ lines, start: index + 1 }, key[2] ?? "");
    if (read.value !== null) {
      fields.set(key[1] ?? "", read.value);
    }
    index = read.next;
  }
  return fields;
}

export function frontmatterOf(text: string): Frontmatter {
  const lines = text.split(/\r?\n/u);
  if (lines[0]?.trimEnd() !== FENCE) {
    return { fields: new Map(), body: text };
  }
  const closing = lines.findIndex(
    (line, index) => index > 0 && line.trimEnd() === FENCE,
  );
  if (closing === -1) {
    return { fields: new Map(), body: text };
  }
  return {
    fields: fieldsOf(lines.slice(1, closing)),
    body: lines.slice(closing + 1).join("\n"),
  };
}
