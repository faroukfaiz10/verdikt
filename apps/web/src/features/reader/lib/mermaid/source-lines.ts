type Traced = { text: string; lines: readonly number[] };

type Cleaning = { pattern: RegExp; by: string };

const LINE_ENDS: Cleaning = { pattern: /\r\n?/g, by: "\n" };

const FRONTMATTER: Cleaning = {
  pattern: /^([^\S\n\r]*)-{3}\s*[\n\r](.*?)[\n\r]\1-{3}\s*[\n\r]+/gs,
  by: "",
};

const DIRECTIVES: Cleaning = {
  pattern:
    /%{2}{\s*(?:(\w+)\s*:|(\w+))\s*(?:(\w+)|((?:(?!}%{2}).|\r?\n)*))?\s*(?:}%{2})?/gi,
  by: "",
};

const COMMENTS: Cleaning = { pattern: /^\s*%%(?!{)[^\n]+\n?/gm, by: "" };

const LEADING_SPACE: Cleaning = { pattern: /^\s+/g, by: "" };

const FLOWCHART_BRACES: Cleaning = { pattern: /}\s*\n/g, by: "}\n" };

const FLOWCHART = /^(?:flowchart|graph)/;

const NOT_SPACE = /\S/;

function traced(source: string): Traced {
  const lines: number[] = [];
  let line = 1;
  for (let index = 0; index < source.length; index += 1) {
    lines.push(line);
    if (source[index] === "\n") line += 1;
  }
  return { text: source, lines };
}

function cleaned({ text, lines }: Traced, { pattern, by }: Cleaning): Traced {
  let kept = "";
  const keptLines: number[] = [];
  let from = 0;
  for (const match of text.matchAll(pattern)) {
    const end = match.index + match[0].length;
    kept += text.slice(from, match.index) + by;
    keptLines.push(...lines.slice(from, match.index));
    for (let offset = 0; offset < by.length; offset += 1) {
      const last = offset === by.length - 1;
      keptLines.push(lines[last ? end - 1 : match.index + offset] ?? 1);
    }
    from = end;
  }
  return {
    text: kept + text.slice(from),
    lines: [...keptLines, ...lines.slice(from)],
  };
}

function cleanedLikeMermaid(source: string): Traced {
  const steps = [LINE_ENDS, FRONTMATTER, DIRECTIVES, COMMENTS, LEADING_SPACE];
  const text = steps.reduce(cleaned, traced(source));
  return FLOWCHART.test(text.text) ? cleaned(text, FLOWCHART_BRACES) : text;
}

function lastFilledLine(rows: readonly string[]): number | null {
  const last = rows.findLastIndex((row) => NOT_SPACE.test(row));
  return last === -1 ? null : last + 1;
}

export function fenceLineOf(
  source: string,
  cleanedLine: number,
): number | null {
  const { text, lines } = cleanedLikeMermaid(source);
  const rows = text.split("\n");
  const last = lastFilledLine(rows);
  if (last === null) return null;
  const line = Math.min(Math.max(Math.trunc(cleanedLine), 1), last);
  const start = rows
    .slice(0, line - 1)
    .reduce((length, row) => length + row.length + 1, 0);
  const firstMark = (rows[line - 1] ?? "").search(NOT_SPACE);
  return lines[start + Math.max(firstMark, 0)] ?? null;
}
