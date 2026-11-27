export type TableShape = { wide: boolean; beforeAfter: boolean };

export const CHANGE_NOTES = 2;

export const CHANGE_LANGUAGE = "diff";

const PATH = /^(?:[\w.@-]+\/)*[\w.@-]+\.[A-Za-z0-9]+$/;

const WIDE_COLUMNS = 6;

export function isPathHeading(text: string): boolean {
  return PATH.test(text);
}

export function tableShape(headers: readonly string[]): TableShape {
  const names = headers.map((header) => header.trim().toLowerCase());
  return {
    wide: names.length >= WIDE_COLUMNS,
    beforeAfter: names.at(-2) === "before" && names.at(-1) === "after",
  };
}
