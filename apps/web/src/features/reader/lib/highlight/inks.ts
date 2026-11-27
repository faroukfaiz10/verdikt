const INKS = [
  "comment",
  "string",
  "number",
  "keyword",
  "function",
  "type",
  "property",
  "tag",
  "added",
  "removed",
] as const;

export type Ink = (typeof INKS)[number];

const EXACT: ReadonlyMap<string, Ink> = new Map([
  ["text.literal", "string"],
  ["boolean", "number"],
  ["punctuation.list_marker", "number"],
  ["punctuation.markup", "comment"],
  ["title", "keyword"],
  ["preproc", "keyword"],
  ["constructor", "function"],
  ["namespace", "type"],
  ["enum", "type"],
  ["diff.plus", "added"],
  ["diff.minus", "removed"],
]);

const PREFIXES: ReadonlyMap<string, Ink> = new Map([
  ["comment", "comment"],
  ["string", "string"],
  ["number", "number"],
  ["constant", "number"],
  ["keyword", "keyword"],
  ["function", "function"],
  ["type", "type"],
  ["property", "property"],
  ["attribute", "property"],
  ["tag", "tag"],
  ["selector", "tag"],
]);

const BY_LANGUAGE: ReadonlyMap<string, ReadonlyMap<string, Ink>> = new Map([
  ["diff", new Map([["attribute", "comment"]])],
]);

function inkOf(tokenName: string, language = ""): Ink | null {
  const own = BY_LANGUAGE.get(language)?.get(tokenName);
  if (own !== undefined) return own;
  const exact = EXACT.get(tokenName);
  if (exact !== undefined) return exact;
  const prefix = tokenName.split(".", 1)[0] ?? "";
  return PREFIXES.get(prefix) ?? null;
}

export function inkIdOf(tokenName: string, language = ""): number {
  const ink = inkOf(tokenName, language);
  return ink === null ? 0 : INKS.indexOf(ink) + 1;
}

export function inkAt(id: number): Ink | null {
  return INKS[id - 1] ?? null;
}

export function marksAChange(id: number): boolean {
  const ink = inkAt(id);
  return ink === "added" || ink === "removed";
}
