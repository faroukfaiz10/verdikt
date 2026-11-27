export type AtRule = { name: string; at: number; prelude: string };

const WATCHED = new Set(["import", "reference", "source", "plugin", "config"]);

const isHex = (char: string | undefined) =>
  char !== undefined && /^[0-9a-fA-F]$/.test(char);
const isNewline = (char: string | undefined) =>
  char === "\n" || char === "\r" || char === "\f";
const isSpace = (char: string | undefined) =>
  char === " " || char === "\t" || isNewline(char);
const isNameChar = (char: string | undefined) =>
  char !== undefined &&
  (/[A-Za-z0-9_-]/.test(char) || char.charCodeAt(0) >= 0x80);

function readEscape(text: string, at: number): { value: string; end: number } {
  const next = text[at + 1];
  if (next === undefined) return { value: "", end: at + 1 };
  if (isNewline(next)) {
    const end = next === "\r" && text[at + 2] === "\n" ? at + 3 : at + 2;
    return { value: "", end };
  }
  if (!isHex(next)) return { value: next, end: at + 2 };
  let cursor = at + 1;
  while (cursor < text.length && cursor - at <= 6 && isHex(text[cursor]))
    cursor += 1;
  const code = Number.parseInt(text.slice(at + 1, cursor), 16);
  if (text[cursor] === "\r" && text[cursor + 1] === "\n") cursor += 2;
  else if (isSpace(text[cursor])) cursor += 1;
  const invalid =
    code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff);
  return { value: String.fromCodePoint(invalid ? 0xfffd : code), end: cursor };
}

function unescapeCss(raw: string): string {
  let out = "";
  let cursor = 0;
  while (cursor < raw.length) {
    if (raw[cursor] === "\\") {
      const escape = readEscape(raw, cursor);
      out += escape.value;
      cursor = escape.end;
    } else {
      out += raw[cursor];
      cursor += 1;
    }
  }
  return out;
}

function stringEnd(text: string, at: number): number {
  const quote = text[at];
  let cursor = at + 1;
  while (cursor < text.length && text[cursor] !== quote)
    cursor += text[cursor] === "\\" ? 2 : 1;
  return Math.min(cursor + 1, text.length);
}

function bareUrlEnd(text: string, at: number): number | null {
  if (text.slice(at, at + 4).toLowerCase() !== "url(") return null;
  if (at > 0 && (isNameChar(text[at - 1]) || text[at - 1] === "\\"))
    return null;
  let cursor = at + 4;
  while (isSpace(text[cursor])) cursor += 1;
  if (text[cursor] === '"' || text[cursor] === "'") return null;
  while (cursor < text.length && text[cursor] !== ")")
    cursor += text[cursor] === "\\" ? 2 : 1;
  return Math.min(cursor + 1, text.length);
}

function commentEnd(text: string, at: number): number {
  const close = text.indexOf("*/", at + 2);
  return close === -1 ? text.length : close + 2;
}

function readName(text: string, at: number): { raw: string; end: number } {
  let cursor = at;
  while (cursor < text.length) {
    if (
      text[cursor] === "\\" &&
      !isNewline(text[cursor + 1]) &&
      cursor + 1 < text.length
    ) {
      cursor = readEscape(text, cursor).end;
    } else if (isNameChar(text[cursor])) {
      cursor += 1;
    } else break;
  }
  return { raw: text.slice(at, cursor), end: cursor };
}

function readPrelude(
  text: string,
  at: number,
): { prelude: string; end: number } {
  let prelude = "";
  let cursor = at;
  while (cursor < text.length && text[cursor] !== ";" && text[cursor] !== "{") {
    const char = text[cursor];
    if (char === "/" && text[cursor + 1] === "*") {
      prelude += " ";
      cursor = commentEnd(text, cursor);
      continue;
    }
    const unit =
      char === '"' || char === "'"
        ? stringEnd(text, cursor)
        : char === "\\"
          ? cursor + 2
          : bareUrlEnd(text, cursor);
    const end = Math.min(unit ?? cursor + 1, text.length);
    prelude += text.slice(cursor, end);
    cursor = end;
  }
  return { prelude: prelude.trim(), end: cursor };
}

export function atRulesIn(css: string): AtRule[] {
  const found: AtRule[] = [];
  let cursor = 0;
  while (cursor < css.length) {
    const char = css[cursor];
    if (char === "/" && css[cursor + 1] === "*")
      cursor = commentEnd(css, cursor);
    else if (char === '"' || char === "'") cursor = stringEnd(css, cursor);
    else if (char === "\\") cursor += 2;
    else if (char === "@") {
      const name = readName(css, cursor + 1);
      const keyword = unescapeCss(name.raw).toLowerCase();
      if (WATCHED.has(keyword)) {
        const body = readPrelude(css, name.end);
        found.push({ name: keyword, at: cursor, prelude: body.prelude });
        cursor = body.end;
      } else cursor = Math.max(name.end, cursor + 1);
    } else cursor = bareUrlEnd(css, cursor) ?? cursor + 1;
  }
  return found;
}

export function leadingPath(prelude: string): string | null {
  const text = prelude.trimStart();
  let raw: string | null = null;
  if (text.startsWith('"') || text.startsWith("'"))
    raw = text.slice(1, stringEnd(text, 0) - 1);
  else if (text.slice(0, 4).toLowerCase() === "url(") {
    let cursor = 4;
    while (isSpace(text[cursor])) cursor += 1;
    if (text[cursor] === '"' || text[cursor] === "'")
      raw = text.slice(cursor + 1, stringEnd(text, cursor) - 1);
    else
      raw = text
        .slice(cursor, (bareUrlEnd(text, 0) ?? text.length + 1) - 1)
        .trim();
  }
  if (raw === null) return null;
  const decoded = unescapeCss(raw);
  return decoded === "" ? null : decoded;
}

export function sourceModifiers(prelude: string): string[] {
  const found: string[] = [];
  for (const match of prelude.matchAll(
    /(?<![\w-])source\(\s*(?:"((?:\\[\s\S]|[^"\\])*)"|'((?:\\[\s\S]|[^'\\])*)')\s*\)/gi,
  )) {
    const decoded = unescapeCss(match[1] ?? match[2] ?? "");
    if (decoded !== "") found.push(decoded);
  }
  return found;
}

export function positionOf(
  css: string,
  offset: number,
): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let cursor = 0; cursor < offset; cursor += 1) {
    const char = css[cursor];
    if (char === "\r" && css[cursor + 1] === "\n") continue;
    if (isNewline(char)) {
      line += 1;
      lineStart = cursor + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}
