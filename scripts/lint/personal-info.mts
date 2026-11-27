import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { homedir, hostname, networkInterfaces, userInfo } from "node:os";
import { relative } from "node:path";
import { pathToFileURL } from "node:url";

const NAME = "personal-info";
const SKIPPED = [/^pnpm-lock\.yaml$/, /\/third-party-licenses\//];
const MIN_LENGTH = 3;
const EXTRA_FILE = ".personal-info.local";
const EXTRA_VARIABLE = "VERDIKT_PERSONAL_INFO";
const EXTRA_WHAT = "an entry of your personal list";
const IN_CI = "CI";

export type Identifier = { value: string; what: string };
export type Hit = { file: string; line: number; what: string };

const escape = (value: string): string =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

export function personalHits(
  files: readonly { file: string; text: string }[],
  identifiers: readonly Identifier[],
): Hit[] {
  const kept = identifiers.filter(({ value }) => value.length >= MIN_LENGTH);
  if (kept.length === 0) return [];
  const patterns = kept.map(({ value, what }) => ({
    what,
    pattern: new RegExp(`(?<![\\w])${escape(value)}(?:'?s)?(?![\\w])`, "i"),
  }));
  return files
    .filter(({ file }) => !SKIPPED.some((skipped) => skipped.test(file)))
    .flatMap(({ file, text }) =>
      text
        .split("\n")
        .flatMap((content, index) =>
          patterns
            .filter(({ pattern }) => pattern.test(content))
            .map(({ what }) => ({ file, line: index + 1, what })),
        ),
    );
}

function run(command: string, args: string[]): string {
  try {
    return execFileSync(command, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

export function localIdentifiers(): Identifier[] {
  const ident = run("git", ["var", "GIT_AUTHOR_IDENT"]);
  const match = /^(.*) <([^>]*)>/.exec(ident);
  const name = match?.[1] ?? "";
  const email = match?.[2] ?? "";
  const computer =
    process.platform === "darwin"
      ? run("scutil", ["--get", "ComputerName"])
      : "";
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((net) => net !== undefined && !net.internal)
    .map((net) => net?.address ?? "");
  return [
    ...name
      .split(/\s+/)
      .map((word) => ({ value: word, what: "your git name" })),
    { value: email, what: "your git email" },
    { value: userInfo().username, what: "your user name" },
    { value: homedir(), what: "your home folder" },
    { value: hostname(), what: "your host name" },
    { value: computer, what: "your computer's name" },
    ...addresses.map((value) => ({
      value,
      what: "an address of this machine",
    })),
  ];
}

export function extraIdentifiers(
  fileText: string | null,
  variable: string | null,
): Identifier[] {
  const fromFile = (fileText ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !line.startsWith("#"));
  const fromVariable = (variable ?? "").split(",").map((value) => value.trim());
  return [...fromFile, ...fromVariable]
    .filter((value) => value !== "")
    .map((value) => ({ value, what: EXTRA_WHAT }));
}

export function identifiersToCheck(
  list: readonly Identifier[],
  local: () => Identifier[],
): Identifier[] {
  return list.length === 0 ? [] : [...local(), ...list];
}

function personalList(): Identifier[] {
  return extraIdentifiers(
    existsSync(EXTRA_FILE) ? readFileSync(EXTRA_FILE, "utf8") : null,
    process.env[EXTRA_VARIABLE] ?? null,
  );
}

function trackedFiles(): string[] {
  return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split(
    "\0",
  );
}

function main(named: readonly string[]): void {
  const identifiers = identifiersToCheck(
    personalList(),
    process.env[IN_CI] === "true" ? () => [] : localIdentifiers,
  );
  if (identifiers.length === 0) {
    console.log(
      `${NAME}: skipped, no personal list (${EXTRA_FILE} or ${EXTRA_VARIABLE})`,
    );
    return;
  }
  const files = (named.length > 0 ? named : trackedFiles())
    .map((file) => relative(process.cwd(), file))
    .filter(
      (file) => file !== "" && existsSync(file) && lstatSync(file).isFile(),
    )
    .flatMap((file) => {
      const buffer = readFileSync(file);
      return buffer.includes(0)
        ? []
        : [{ file, text: buffer.toString("utf8") }];
    });
  const hits = personalHits(files, identifiers);
  console.log(`${NAME}: ${files.length} file(s) checked`);
  for (const { file, line, what } of hits)
    console.error(`${file}:${line}: holds ${what}`);
  if (hits.length > 0) {
    console.error(
      `\n${NAME}: ${hits.length} line(s) hold something personal to whoever runs this check. Nothing personal goes in the repo: use a placeholder (Alex, alex@example.com, /Users/someone), and keep your own setup in your agent config.`,
    );
    process.exitCode = 1;
  }
}

const entry = process.argv[1];
if (
  entry !== undefined &&
  existsSync(entry) &&
  import.meta.url === pathToFileURL(realpathSync(entry)).href
)
  main(process.argv.slice(2));
