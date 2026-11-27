const IMAGE_SHAPE = /@\{[^}]*?\bimg\s*:/g;

const FETCHES = [/url\((?!\s*["']?\s*#)/i, /image-set\(/i, /@import/i] as const;

const CSS_ESCAPE = /\\(?:[\da-f]{1,6}[\t ]?|.)/gi;

const HEX_ESCAPE = /^[\da-f]+/i;

const HEX = 16;

function lineAt(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

function decoded(escape: string): string {
  const body = escape.slice(1);
  const hex = HEX_ESCAPE.exec(body)?.[0];
  return hex === undefined
    ? body
    : String.fromCodePoint(Number.parseInt(hex, HEX));
}

function unescaped(line: string): string {
  return line.replace(CSS_ESCAPE, decoded);
}

function firstImageShape(source: string): number | null {
  const [match] = source.matchAll(IMAGE_SHAPE);
  return match === undefined
    ? null
    : lineAt(source, match.index + match[0].length);
}

export function reachesOutside(text: string): boolean {
  const plain = unescaped(text);
  return FETCHES.some((fetch) => fetch.test(plain));
}

function firstFetch(source: string): number | null {
  const index = source.split("\n").findIndex((line) => reachesOutside(line));
  return index === -1 ? null : index + 1;
}

export function loadsUrl(source: string): number | null {
  const lines = [firstImageShape(source), firstFetch(source)].filter(
    (line) => line !== null,
  );
  return lines.length === 0 ? null : Math.min(...lines);
}
