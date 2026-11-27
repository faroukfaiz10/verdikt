import { readFileSync } from "node:fs";

const TYPES = [
  "feat",
  "fix",
  "perf",
  "refactor",
  "test",
  "docs",
  "build",
  "chore",
  "revert",
] as const;

const HEADER = new RegExp(
  `^(?:${TYPES.join("|")})(?:\\([a-z0-9-]+\\))?!?: \\S`,
);
const GIT_MADE = /^(?:Merge |Revert "|fixup! |squash! |amend! )/;
const MAX_HEADER = 100;

export function commitMessageProblem(message: string): string | null {
  const header =
    message
      .split("\n")
      .find((line) => line.trim() !== "" && !line.startsWith("#")) ?? "";
  if (GIT_MADE.test(header)) return null;
  if (!HEADER.test(header)) {
    return `"${header}" is not a Conventional Commit. Write "<type>(<scope>)?: <summary>", where type is one of ${TYPES.join(", ")}, for instance "fix(terminal): keep the cursor after a resize".`;
  }
  if (header.length > MAX_HEADER) {
    return `The first line has ${header.length} characters; keep it under ${MAX_HEADER} and put the rest in the body.`;
  }
  return null;
}

if (process.argv[1] === import.meta.filename) {
  const file = process.argv[2];
  if (file === undefined) {
    console.error("usage: commit-message.mts <commit message file>");
    process.exit(2);
  }
  const problem = commitMessageProblem(readFileSync(file, "utf8"));
  if (problem !== null) {
    console.error(`commit-msg: ${problem}`);
    process.exit(1);
  }
}
