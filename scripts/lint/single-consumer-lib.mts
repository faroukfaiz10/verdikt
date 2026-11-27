import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import ts from "@typescript/typescript6";

export const RULE = "single-consumer-lib";
export const MAX_MERGED_LINES = 400;
export const PROJECTS = [
  "apps/web/tsconfig.json",
  "apps/web/tsconfig.app.json",
].filter((path) => existsSync(path));

export type Violation = { file: string; consumer: string };

const SCANNED = /\.(?:[cm]?ts|tsx|[cm]?js|jsx)$/;
const SKIPPED_DIRS = new Set(["node_modules", "dist"]);
const MOCK_METHODS = new Set(["mock", "doMock", "importActual", "importMock"]);
const OPT_OUT = /^\/[/*]\s*single-consumer-lib-disable\b/;
const SECOND_CONSUMER_ARRIVES_WITH_E2E = new Set([
  "apps/web/src/lib/first-launch-mark.ts",
]);

function readProject(projectPath: string): ts.ParsedCommandLine {
  const absolute = resolve(projectPath);
  const loaded = ts.readConfigFile(absolute, (path) => ts.sys.readFile(path));
  if (loaded.error)
    throw new Error(
      ts.flattenDiagnosticMessageText(loaded.error.messageText, "\n"),
    );
  if (!loaded.config)
    throw new Error(`${RULE}: cannot read the project ${projectPath}`);
  return ts.parseJsonConfigFileContent(
    loaded.config,
    ts.sys,
    dirname(absolute),
    undefined,
    absolute,
  );
}

function sourcesUnder(dir: string): string[] {
  const found: string[] = [];
  const pending = [dir];
  for (
    let current = pending.pop();
    current !== undefined;
    current = pending.pop()
  ) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) pending.push(path);
      } else if (entry.isFile() && SCANNED.test(entry.name)) found.push(path);
    }
  }
  return found;
}

function literalText(node: ts.Node | undefined): string | null {
  return node !== undefined &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : null;
}

function specifiersIn(path: string): string[] {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    false,
  );
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier
    ) {
      if (ts.isStringLiteral(node.moduleSpecifier))
        found.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node)) {
      const [first] = node.arguments;
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        if (first && ts.isStringLiteral(first)) found.push(first.text);
      } else if (
        ts.isPropertyAccessExpression(node.expression) &&
        MOCK_METHODS.has(node.expression.name.text)
      ) {
        const text = literalText(first);
        if (text !== null) found.push(text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const lineCount = (text: string) => text.split("\n").length;

function optsOut(text: string): boolean {
  const ranges = ts.getLeadingCommentRanges(text, 0) ?? [];
  return ranges.some((range) => OPT_OUT.test(text.slice(range.pos, range.end)));
}

const isCandidate = (path: string) =>
  /\.tsx?$/.test(path) &&
  !/\.d\.tsx?$/.test(path) &&
  path.split(sep).includes("lib");

function ignoredByGit(dir: string, files: string[]): Set<string> {
  const run = spawnSync("git", ["check-ignore", "--stdin", "-z"], {
    cwd: dir,
    input: files.join("\0"),
    encoding: "utf8",
  });
  if (run.status !== 0) return new Set();
  return new Set(
    run.stdout
      .split("\0")
      .filter((path) => path !== "")
      .map((path) => resolve(dir, path)),
  );
}

export function singleConsumerLibs(projectPath: string): Violation[] {
  const project = readProject(projectPath);
  const ownFiles = project.fileNames.map((path) => resolve(path));
  const scanned = new Set([
    ...ownFiles,
    ...sourcesUnder(dirname(resolve(projectPath))),
  ]);
  const consumers = new Map<string, Set<string>>();
  for (const file of scanned) {
    for (const specifier of specifiersIn(file)) {
      const { resolvedModule } = ts.resolveModuleName(
        specifier,
        file,
        project.options,
        ts.sys,
      );
      if (!resolvedModule || resolvedModule.isExternalLibraryImport) continue;
      const target = resolve(resolvedModule.resolvedFileName);
      if (target === file) continue;
      const users = consumers.get(target) ?? new Set<string>();
      users.add(file);
      consumers.set(target, users);
    }
  }
  const violations: Violation[] = [];
  const candidates = ownFiles.filter(isCandidate);
  const ignored = ignoredByGit(dirname(resolve(projectPath)), candidates);
  for (const file of candidates.filter((path) => !ignored.has(path))) {
    const users = consumers.get(file);
    if (users?.size !== 1) continue;
    const [consumer = ""] = users;
    const text = readFileSync(file, "utf8");
    if (optsOut(text)) continue;
    if (SECOND_CONSUMER_ARRIVES_WITH_E2E.has(relative(process.cwd(), file)))
      continue;
    if (
      lineCount(text) + lineCount(readFileSync(consumer, "utf8")) >
      MAX_MERGED_LINES
    )
      continue;
    violations.push({ file, consumer });
  }
  return violations.toSorted((left, right) =>
    left.file.localeCompare(right.file),
  );
}

function main(): void {
  const violations = PROJECTS.flatMap((project) => singleConsumerLibs(project));
  console.log(`${RULE}: ${PROJECTS.length} project(s) checked`);
  const cwd = process.cwd();
  for (const { file, consumer } of violations) {
    console.error(
      `${relative(cwd, file)}: only ${relative(cwd, consumer)} imports it`,
    );
  }
  if (violations.length > 0) {
    console.error(
      `\n${RULE}: ${violations.length} lib file(s) with a single consumer. Move the code into the file that uses it. A lib file stays when it has a second consumer (its own spec counts), when git ignores it, as generated code, when merging would exceed ${MAX_MERGED_LINES} lines, or when it opens with "// single-consumer-lib-disable -- <reason>".`,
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
  main();
