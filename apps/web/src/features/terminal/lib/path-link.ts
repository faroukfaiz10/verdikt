import { fileNameOf, type PathTarget } from "~/hooks/use-open-path";

type FoundPath = {
  start: number;
  end: number;
  written: string;
  target: PathTarget;
};

const WRITTEN_PATH =
  /(?<![\p{L}\p{N}_.@+~/:-])(?<path>[\p{L}\p{N}_.@+~/-]*[\p{L}\p{N}_@+~/-])(?::(?<line>\d+)(?::(?<column>\d+))?|\((?<parenLine>\d+)(?:, ?(?<parenColumn>\d+))?\))?/gu;
const FILE_NAME =
  /(?:^[^.]+.*\.[\p{L}\p{N}]*\p{L}[\p{L}\p{N}]*|^\.[\p{L}\p{N}][\p{L}\p{N}._-]*)$/u;
const WORD_SO_FAR = /\S*$/u;
const URL_SCHEME = /[a-z][a-z\d+.-]*:\/\//iu;

function numberOf(written: string | undefined): number | null {
  return written === undefined ? null : Number(written);
}

function staysUnder(segments: readonly string[]): boolean {
  let depth = 0;
  for (const segment of segments) {
    if (segment === "..") {
      depth -= 1;
      if (depth < 0) {
        return false;
      }
    } else if (segment !== "" && segment !== ".") {
      depth += 1;
    }
  }
  return true;
}

function insideRoot(path: string, root: string): boolean {
  if (path.startsWith("~")) {
    return false;
  }
  if (!path.startsWith("/")) {
    return staysUnder(path.split("/"));
  }
  const top = root.replace(/\/+$/u, "");
  return (
    top !== "" &&
    path.startsWith(`${top}/`) &&
    staysUnder(path.slice(top.length + 1).split("/"))
  );
}

function isFilePath(path: string): boolean {
  return path.includes("/") && FILE_NAME.test(fileNameOf(path));
}

function insideAddress(text: string, start: number): boolean {
  const word = WORD_SO_FAR.exec(text.slice(0, start))?.[0] ?? "";
  return URL_SCHEME.test(word);
}

export function pathsIn(text: string, root: string): FoundPath[] {
  return [...text.matchAll(WRITTEN_PATH)].flatMap((match) => {
    const groups = match.groups ?? {};
    const path = groups.path ?? "";
    if (
      !isFilePath(path) ||
      !insideRoot(path, root) ||
      insideAddress(text, match.index)
    ) {
      return [];
    }
    return [
      {
        start: match.index,
        end: match.index + match[0].length,
        written: match[0],
        target: {
          path,
          line: numberOf(groups.line ?? groups.parenLine),
          column: numberOf(groups.column ?? groups.parenColumn),
        },
      },
    ];
  });
}
