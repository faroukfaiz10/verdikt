export type BlockShape =
  | { kind: "heading"; level: number }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: readonly string[] }
  | { kind: "quote"; paragraphs: readonly string[] }
  | { kind: "code"; lines: number }
  | { kind: "table"; rows: number }
  | { kind: "change"; notes: readonly string[]; lines: number }
  | { kind: "rule" }
  | { kind: "diagram" };

const COLUMN_WIDTH = 680;
const CHARACTER_WIDTH = 7.4;
const CHARACTERS_PER_LINE = Math.floor(COLUMN_WIDTH / CHARACTER_WIDTH);
const HEADING_HEIGHTS = [64, 76, 56];
const MINOR_HEADING_HEIGHT = 48;
const DIAGRAM_HEIGHT = 280;
const FRAMED = new Set<BlockShape["kind"]>([
  "quote",
  "code",
  "table",
  "change",
  "diagram",
]);

function wrappedLines(text: string): number {
  return Math.max(1, Math.ceil(text.length / CHARACTERS_PER_LINE));
}

export function estimateHeight(shape: BlockShape): number {
  switch (shape.kind) {
    case "heading": {
      return HEADING_HEIGHTS[shape.level - 1] ?? MINOR_HEADING_HEIGHT;
    }
    case "paragraph": {
      return wrappedLines(shape.text) * 26;
    }
    case "list": {
      return shape.items.reduce(
        (height, item) => height + wrappedLines(item) * 26 + 6,
        0,
      );
    }
    case "quote": {
      return (
        shape.paragraphs.reduce(
          (height, paragraph) => height + wrappedLines(paragraph) * 25 + 8,
          0,
        ) + 24
      );
    }
    case "code": {
      return shape.lines * 20 + 30;
    }
    case "table": {
      return shape.rows * 37;
    }
    case "change": {
      return (
        shape.notes.reduce(
          (height, note) => height + wrappedLines(note) * 21 + 20,
          40,
        ) +
        shape.lines * 20 +
        14
      );
    }
    case "rule": {
      return 49;
    }
    case "diagram": {
      return DIAGRAM_HEIGHT;
    }
  }
}

function changeGap(previous: BlockShape): number {
  if (previous.kind === "heading") return 14;
  return previous.kind === "change" ? 20 : 28;
}

function headingGap(previous: BlockShape, level: number): number {
  if (previous.kind === "heading") return 10;
  if (level <= 2) return 44;
  return level === 3 ? 34 : 28;
}

export function blockGap(
  previous: BlockShape | null,
  block: BlockShape,
): number {
  if (previous === null) return 0;
  if (block.kind === "change") return changeGap(previous);
  if (block.kind === "heading") return headingGap(previous, block.level);
  if (previous.kind === "heading") return previous.level === 1 ? 18 : 12;
  return FRAMED.has(previous.kind) || FRAMED.has(block.kind) ? 20 : 16;
}
