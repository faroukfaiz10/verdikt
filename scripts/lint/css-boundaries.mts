import {
  existsSync,
  globSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from "node:fs";
import {
  dirname,
  isAbsolute,
  join,
  matchesGlob,
  relative,
  resolve,
} from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import boundariesPlugin from "eslint-plugin-boundaries";

import {
  atRulesIn,
  leadingPath,
  positionOf,
  sourceModifiers,
} from "./css-boundaries-syntax.mts";
import { parseJsonc } from "./lint-targets.mts";

export const RULE = "css-boundaries";

export type Boundaries = {
  settings: Record<string, unknown>;
  dependencies: unknown;
};
export type Violation = {
  file: string;
  line: number;
  column: number;
  message: string;
};

type Aliases = {
  entries: Array<{ key: string; target: string }>;
  viteRoot: string;
};
type Target =
  | { kind: "file"; path: string }
  | { kind: "module"; specifier: string }
  | { kind: "missing" };

const EXTENSIONS = ["", ".css", ".ts", ".tsx", ".js", ".mjs", ".cjs"];
const CSS_NODE_KIND = "css-import";
const CSS_NODE_SELECTOR = "CssAtRule > Literal";

const asList = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : Array.isArray(value)
      ? value.filter((item) => typeof item === "string")
      : [];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fieldOf = (value: unknown, key: string): unknown =>
  isRecord(value) ? value[key] : undefined;

const isCallable = (value: unknown): value is (...args: unknown[]) => unknown =>
  typeof value === "function";

function readJson(path: string): unknown {
  return parseJsonc(path, readFileSync(path, "utf8"));
}

function rootOf(boundaries: Boundaries): string {
  const root = boundaries.settings["boundaries/root-path"];
  return typeof root === "string" ? root : process.cwd();
}

export function boundariesOf(configPath: string): Boundaries {
  const config = readJson(configPath);
  const rule = fieldOf(fieldOf(config, "rules"), "boundaries/dependencies");
  const settings = fieldOf(config, "settings");
  return {
    settings: {
      ...(isRecord(settings) ? settings : {}),
      "boundaries/root-path": resolve(dirname(configPath), "..", ".."),
    },
    dependencies: Array.isArray(rule) ? rule[1] : undefined,
  };
}

export function stylesheetsOf(boundaries: Boundaries): string[] {
  const root = rootOf(boundaries);
  const ignored = asList(boundaries.settings["boundaries/ignore"]);
  const found = new Set<string>();
  for (const pattern of asList(boundaries.settings["boundaries/include"])) {
    for (const match of globSync(pattern, { cwd: root })) {
      if (!match.endsWith(".css")) continue;
      if (ignored.some((ignore) => matchesGlob(match, ignore))) continue;
      found.add(resolve(root, match));
    }
  }
  return [...found].toSorted();
}

const isDirectory = (path: string) =>
  statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
const isFile = (path: string) =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

function filesBelow(path: string): string[] {
  if (!isDirectory(path)) return [path];
  return readdirSync(path, { recursive: true, encoding: "utf8" })
    .map((entry) => join(path, entry))
    .filter(isFile)
    .toSorted();
}

function scanRootFiles(pattern: string, sheetDir: string): string[] {
  const absolute = isAbsolute(pattern) ? pattern : resolve(sheetDir, pattern);
  const matches = /[*?{[]/.test(pattern)
    ? globSync(absolute).toSorted()
    : [absolute];
  return matches.flatMap(filesBelow);
}

const aliasCache = new Map<string, Aliases>();

function aliasesOf(boundaries: Boundaries): Aliases {
  const root = rootOf(boundaries);
  const resolver = boundaries.settings["import/resolver"];
  const project = asList(
    fieldOf(fieldOf(resolver, "typescript"), "project"),
  )[0];
  const tsconfig = project === undefined ? null : resolve(root, project);
  const key = `${root}\0${tsconfig ?? ""}`;
  const cached = aliasCache.get(key);
  if (cached) return cached;
  const aliases: Aliases = {
    entries: [],
    viteRoot: tsconfig === null ? root : dirname(tsconfig),
  };
  if (tsconfig !== null) {
    try {
      const options = fieldOf(readJson(tsconfig), "compilerOptions");
      const baseUrl = fieldOf(options, "baseUrl");
      const base =
        typeof baseUrl === "string"
          ? resolve(dirname(tsconfig), baseUrl)
          : dirname(tsconfig);
      const paths = fieldOf(options, "paths");
      for (const [alias, targets] of Object.entries(
        isRecord(paths) ? paths : {},
      )) {
        const first = asList(targets)[0];
        if (first !== undefined)
          aliases.entries.push({
            key: alias,
            target: resolve(base, first.replace(/\*$/, "")),
          });
      }
    } catch {
      aliases.entries = [];
    }
  }
  aliasCache.set(key, aliases);
  return aliases;
}

function locate(
  specifier: string,
  sheetDir: string,
  aliases: Aliases,
): string | null {
  const path = specifier.replace(/[?#][\s\S]*$/, "");
  if (path.startsWith(".")) return resolve(sheetDir, path);
  if (path.startsWith("/"))
    return existsSync(path) ? path : join(aliases.viteRoot, path);
  for (const { key, target } of aliases.entries) {
    if (key.endsWith("*")) {
      const prefix = key.slice(0, -1);
      if (path.startsWith(prefix))
        return join(target, path.slice(prefix.length));
    } else if (path === key) return target;
  }
  return null;
}

function packageFields(dir: string, fields: string[]): string[] {
  try {
    const manifest = readJson(join(dir, "package.json"));
    return fields
      .map((field) => fieldOf(manifest, field))
      .filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function fileFor(path: string, entryFields: string[]): string | null {
  const candidates = isDirectory(path)
    ? [...packageFields(path, entryFields), "index"].map((entry) =>
        resolve(path, entry),
      )
    : [path];
  for (const candidate of candidates) {
    for (const extension of EXTENSIONS) {
      if (isFile(candidate + extension)) return candidate + extension;
    }
  }
  return null;
}

function targetOf(
  specifier: string,
  rule: string,
  sheetDir: string,
  aliases: Aliases,
): Target {
  const local = specifier.replace(/[?#][\s\S]*$/, "");
  if (/^file:/i.test(local)) return lookup(fileURLToPath(local), rule);
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(local) || local.startsWith("//"))
    return { kind: "module", specifier };
  const path = locate(specifier, sheetDir, aliases);
  return path === null ? { kind: "module", specifier } : lookup(path, rule);
}

function lookup(path: string, rule: string): Target {
  const fields =
    rule === "import" || rule === "reference" ? ["style", "main"] : ["main"];
  const file = fileFor(path, fields);
  return file === null ? { kind: "missing" } : { kind: "file", path: file };
}

const pluginSettings = new WeakMap<Boundaries, Record<string, unknown>>();

function settingsFor(boundaries: Boundaries): Record<string, unknown> {
  let settings = pluginSettings.get(boundaries);
  if (!settings) {
    settings = {
      ...boundaries.settings,
      "import/resolver": { node: {} },
      "boundaries/dependency-nodes": [],
      "boundaries/additional-dependency-nodes": [
        { selector: CSS_NODE_SELECTOR, kind: "value", name: CSS_NODE_KIND },
      ],
    };
    pluginSettings.set(boundaries, settings);
  }
  return settings;
}

function ruleContext(
  boundaries: Boundaries,
  file: string,
  options: unknown[],
  sink: string[],
) {
  return {
    id: RULE,
    filename: file,
    physicalFilename: file,
    cwd: rootOf(boundaries),
    options,
    settings: settingsFor(boundaries),
    getFilename: () => file,
    getPhysicalFilename: () => file,
    getCwd: () => rootOf(boundaries),
    report: (descriptor: { message: string }) => sink.push(descriptor.message),
  };
}

function visitorOf(
  rule: { create: unknown },
  context: ReturnType<typeof ruleContext>,
  selector: string,
): ((node: unknown) => unknown) | null {
  const visitors: unknown = Reflect.apply(
    isCallable(rule.create) ? rule.create : () => null,
    rule,
    [context],
  );
  const visit = fieldOf(visitors, selector);
  return isCallable(visit) ? visit : null;
}

function unknownFileMessages(boundaries: Boundaries, file: string): string[] {
  const sink: string[] = [];
  const visit = visitorOf(
    boundariesPlugin.rules["no-unknown-files"],
    ruleContext(boundaries, file, [], sink),
    "Program",
  );
  visit?.({ type: "Program" });
  return sink;
}

function dependencyChecker(
  boundaries: Boundaries,
  file: string,
): ((source: string) => string[]) | null {
  const sink: string[] = [];
  const visit = visitorOf(
    boundariesPlugin.rules.dependencies,
    ruleContext(boundaries, file, [boundaries.dependencies], sink),
    CSS_NODE_SELECTOR,
  );
  if (!visit) return null;
  return (source: string): string[] => {
    sink.length = 0;
    visit({
      type: "Literal",
      value: source,
      raw: JSON.stringify(source),
      parent: { type: "CssAtRule" },
    });
    return [...sink];
  };
}

export function cssBoundaryViolations(
  boundaries: Boundaries,
  file: string,
  css?: string,
): Violation[] {
  const absolute = resolve(file);
  const text = css ?? readFileSync(absolute, "utf8");
  const violations: Violation[] = unknownFileMessages(boundaries, absolute).map(
    (message) => ({
      file,
      line: 1,
      column: 1,
      message,
    }),
  );
  const check = dependencyChecker(boundaries, absolute);
  if (!check) return violations;
  const sheetDir = dirname(absolute);
  const aliases = aliasesOf(boundaries);
  for (const atRule of atRulesIn(text)) {
    const messages = new Set<string>();
    const scanRoots: string[] = [];
    const named = leadingPath(atRule.prelude);
    if (atRule.name === "source") {
      if (named !== null) scanRoots.push(named);
    } else {
      scanRoots.push(...sourceModifiers(atRule.prelude));
      if (named !== null) {
        const target = targetOf(named, atRule.name, sheetDir, aliases);
        if (target.kind === "missing") {
          messages.add(
            `"${named}" resolves to no file, so the layer it reaches cannot be checked`,
          );
        } else {
          for (const message of check(
            target.kind === "file" ? target.path : target.specifier,
          ))
            messages.add(message);
        }
      }
    }
    for (const root of scanRoots) {
      for (const scanned of scanRootFiles(root, sheetDir)) {
        for (const message of check(scanned)) messages.add(message);
      }
    }
    const { line, column } = positionOf(text, atRule.at);
    for (const message of [...messages].toSorted())
      violations.push({ file, line, column, message });
  }
  return violations;
}

function main(): void {
  const configs = globSync("apps/*/.oxlintrc.json")
    .toSorted()
    .filter((path) =>
      readFileSync(path, "utf8").includes('"boundaries/include"'),
    );
  const violations: Violation[] = [];
  let sheets = 0;
  for (const config of configs) {
    const boundaries = boundariesOf(config);
    for (const sheet of stylesheetsOf(boundaries)) {
      sheets += 1;
      violations.push(...cssBoundaryViolations(boundaries, sheet));
    }
  }
  console.log(
    `${RULE}: ${sheets} stylesheet(s) checked across ${configs.length} app(s)`,
  );
  for (const violation of violations) {
    console.error(
      `${relative(process.cwd(), violation.file)}:${violation.line}:${violation.column}: ${violation.message}`,
    );
  }
  if (violations.length > 0) {
    console.error(
      `\n${RULE}: ${violations.length} violation(s). Stylesheets sit in the same layers as TypeScript; those layers are the boundaries/elements of the app's .oxlintrc.json.`,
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
