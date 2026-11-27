import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

import {
  RULE as CSS_RULE,
  boundariesOf,
  cssBoundaryViolations,
} from "./css-boundaries.mts";
import {
  backSamples,
  backScaffold,
  type BackPackage,
} from "./rule-fixtures-back.mts";
import { dbSamples, type DbPackage } from "./rule-fixtures-db.mts";
import {
  desktopSamples,
  type DesktopPackage,
} from "./rule-fixtures-desktop.mts";
import {
  FRONT_FAMILIES,
  NEIGHBOUR,
  NEIGHBOUR_ENTRY,
  type FrontApp,
} from "./rule-fixtures-front-kit.mts";
import { frontSamples, frontScaffold } from "./rule-fixtures-front.mts";
import { hostSamples, type HostPackage } from "./rule-fixtures-host.mts";
import {
  FolderLedger,
  TAG,
  broken,
  isVacuous,
  judge,
  rulesByFile,
  sweep,
  type Diagnostic,
  type Outcome,
  type Sample,
} from "./rule-fixtures-kit.mts";
import { sdkSamples, type SdkPackage } from "./rule-fixtures-sdk.mts";
import {
  serverContractSamples,
  type ServerContractPackage,
} from "./rule-fixtures-server-contract.mts";
import { serverSamples, type ServerPackage } from "./rule-fixtures-server.mts";

type Target = {
  label: string;
  config: string;
  scope: string;
  scaffold: Sample[];
  samples: Sample[];
  precheck: (() => string | null) | null;
};

type Report = { problems: string[]; outcomes: Outcome[] };

const OXLINT = join(
  "node_modules",
  ".bin",
  process.platform === "win32" ? "oxlint.cmd" : "oxlint",
);
const LEDGER = join(
  "node_modules",
  ".cache",
  "lint-rule-fixtures",
  "created-folders.json",
);
const PLUGIN_ROOT = "oxlint-plugins";

const FRONT_APPS: FrontApp[] = [
  {
    config: "apps/web/.oxlintrc.json",
    scope: "apps/web/src",
    families: new Set(FRONT_FAMILIES),
    generatedHooks: null,
  },
];

const BACK_PACKAGES: BackPackage[] = [
  { config: "packages/core/.oxlintrc.json", scope: "packages/core/src" },
];

const SDK_PACKAGES: SdkPackage[] = [
  { config: "packages/sdk/.oxlintrc.json", scope: "packages/sdk/src" },
];

const SERVER_CONTRACT_PACKAGES: ServerContractPackage[] = [
  {
    config: "packages/server-contract/.oxlintrc.json",
    scope: "packages/server-contract/src",
  },
];

const HOST_PACKAGES: HostPackage[] = [
  { config: "packages/host/.oxlintrc.json", scope: "packages/host/src" },
];

const SERVER_PACKAGES: ServerPackage[] = [
  { config: "apps/server/.oxlintrc.json", scope: "apps/server/src" },
];

const DESKTOP_PACKAGES: DesktopPackage[] = [
  { config: "apps/desktop/.oxlintrc.json", scope: "apps/desktop/src" },
];

const DB_PACKAGES: DbPackage[] = [
  { config: "packages/db/.oxlintrc.json", scope: "packages/db/src" },
];

function neighbourCheck(app: FrontApp): () => string | null {
  const entry = join(app.scope, "features", NEIGHBOUR, NEIGHBOUR_ENTRY);
  return () =>
    existsSync(`${entry}.tsx`) || existsSync(`${entry}.ts`)
      ? null
      : `${TAG} the slice-isolation fixture of ${app.config} imports ${entry}, which does not exist. boundaries treats an alias it cannot resolve as an external module and allows it, so the fixture would pass without proving anything. Point the fixture at the neighbour slice's current entry point.`;
}

const targets: Target[] = [
  ...FRONT_APPS.map((app) => ({
    label: app.config,
    config: app.config,
    scope: app.scope,
    scaffold: frontScaffold(app),
    samples: frontSamples(app),
    precheck: neighbourCheck(app),
  })),
  ...BACK_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: backScaffold(pkg),
    samples: backSamples(pkg),
    precheck: null,
  })),
  ...SDK_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: sdkSamples(pkg),
  })),
  ...SERVER_CONTRACT_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: serverContractSamples(pkg),
  })),
  ...HOST_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: hostSamples(pkg),
  })),
  ...SERVER_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: serverSamples(pkg),
  })),
  ...DESKTOP_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: desktopSamples(pkg),
  })),
  ...DB_PACKAGES.map((pkg) => ({
    label: pkg.config,
    config: pkg.config,
    scope: pkg.scope,
    scaffold: [],
    precheck: null,
    samples: dbSamples(pkg),
  })),
];

async function customRuleIds(): Promise<string[]> {
  const ids: string[] = [];
  if (!existsSync(PLUGIN_ROOT)) return ids;
  for (const area of readdirSync(PLUGIN_ROOT, { withFileTypes: true })) {
    if (!area.isDirectory()) continue;
    for (const folder of readdirSync(join(PLUGIN_ROOT, area.name), {
      withFileTypes: true,
    })) {
      const entry = join(PLUGIN_ROOT, area.name, folder.name, "index.js");
      if (!folder.isDirectory() || !existsSync(entry)) continue;
      const loaded: unknown = await import(pathToFileURL(entry).href);
      ids.push(...pluginRuleIds(entry, loaded));
    }
  }
  return ids.toSorted();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function pluginRuleIds(entry: string, loaded: unknown): string[] {
  const plugin = isRecord(loaded) ? loaded.default : null;
  const meta = isRecord(plugin) ? plugin.meta : null;
  const name = isRecord(meta) ? meta.name : null;
  if (!isRecord(plugin) || typeof name !== "string") {
    throw new TypeError(`${entry} exports no plugin with a meta.name`);
  }
  const rules = isRecord(plugin.rules) ? plugin.rules : {};
  return Object.keys(rules).map((rule) => `${name}/${rule}`);
}

function uncovered(ids: string[], runnable: Target[]): string | null {
  const proved = new Set(
    runnable.flatMap((target) =>
      target.samples.flatMap((sample) => sample.fires),
    ),
  );
  const missing = ids.filter((id) => !proved.has(id));
  if (missing.length === 0) return null;
  return `${TAG} ${missing.length} custom rule(s) have no fixture proving they fire: ${missing.join(", ")}. Add an expect fixture for each to the scripts/lint/rule-fixtures-<package>.mts of the package whose config switches it on.`;
}

const asRepoPath = (filename: string): string =>
  isAbsolute(filename) ? relative(process.cwd(), filename) : filename;

function oxlintDiagnostics(target: Target): Diagnostic[] | string {
  const run = spawnSync(
    OXLINT,
    ["-c", target.config, "--format", "json", target.scope],
    {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    },
  );
  if (run.error || !run.stdout) {
    return `${TAG} oxlint could not be run on ${target.config}: ${run.error?.message ?? run.stderr}`;
  }
  const printed = run.stdout.trim();
  if (!printed.startsWith("{")) {
    return `${TAG} oxlint printed prose instead of JSON for ${target.config}. Its config parser refuses unknown fields, so one stray option turns the whole file off. Output:\n${printed.slice(0, 2000)}`;
  }
  const parsed: unknown = JSON.parse(printed);
  const diagnostics: unknown = isRecord(parsed) ? parsed.diagnostics : null;
  if (!Array.isArray(diagnostics)) {
    return `${TAG} oxlint's JSON for ${target.config} has no diagnostics array.`;
  }
  return diagnostics.map((diagnostic: unknown) => toDiagnostic(diagnostic));
}

function textField(record: unknown, field: string): string | null {
  const value = isRecord(record) ? record[field] : null;
  return typeof value === "string" ? value : null;
}

function toDiagnostic(diagnostic: unknown): Diagnostic {
  const filename = textField(diagnostic, "filename");
  return {
    code: textField(diagnostic, "code"),
    filename:
      filename === null || filename === "" ? null : asRepoPath(filename),
  };
}

function stylesheetDiagnostics(target: Target): Diagnostic[] {
  const sheets = target.samples.filter((sample) =>
    sample.path.endsWith(".css"),
  );
  if (sheets.length === 0) return [];
  const boundaries = boundariesOf(target.config);
  return sheets.flatMap((sample) =>
    cssBoundaryViolations(boundaries, sample.path).map(() => ({
      code: CSS_RULE,
      filename: sample.path,
    })),
  );
}

function exercise(
  target: Target,
  ledger: FolderLedger,
  report: Report,
): number {
  for (const file of target.scaffold) ledger.write(file.path, file.source);
  const stale = target.precheck === null ? null : target.precheck();
  if (stale !== null && stale !== "") {
    report.problems.push(stale);
    return 0;
  }
  for (const sample of target.samples) ledger.write(sample.path, sample.source);
  const linted = oxlintDiagnostics(target);
  if (typeof linted === "string") {
    report.problems.push(linted);
    return 0;
  }
  const fired = rulesByFile([...linted, ...stylesheetDiagnostics(target)]);
  for (const sample of target.samples) {
    report.outcomes.push(
      judge(sample, target.config, fired.get(sample.path) ?? new Set()),
    );
  }
  return target.samples.length;
}

function printBreach(outcome: Outcome): void {
  const block = [outcome.sample.guards];
  if (outcome.quiet.length > 0)
    block.push(`  still silent, expected to fire: ${outcome.quiet.join(", ")}`);
  if (outcome.loud.length > 0)
    block.push(`  fired where it must stay off: ${outcome.loud.join(", ")}`);
  block.push(`  config: ${outcome.config}`, `  file: ${outcome.sample.path}`);
  console.error(`\n${block.join("\n")}`);
}

function tidy(ledger: FolderLedger): void {
  sweep(targets.map((target) => target.scope));
  ledger.release();
}

async function main(): Promise<number> {
  const ledger = new FolderLedger(LEDGER);
  tidy(ledger);
  const runnable: Target[] = [];
  for (const target of targets) {
    if (existsSync(target.config) && existsSync(target.scope))
      runnable.push(target);
    else
      console.log(
        `${TAG} ${target.config} or ${target.scope} does not exist yet, skipping it`,
      );
  }
  const report: Report = { problems: [], outcomes: [] };
  if (runnable.length === targets.length) {
    const gap = uncovered(await customRuleIds(), runnable);
    if (gap !== null) report.problems.push(gap);
  }
  for (const target of targets) {
    for (const sample of [...target.scaffold, ...target.samples]) {
      if (!sample.path.startsWith(`${target.scope}/`))
        report.problems.push(
          `${TAG} the fixture "${sample.guards}" (${sample.path}) sits outside ${target.scope}, the only folder this script lints with ${target.config}, so it would pass without checking anything. Move it under ${target.scope}/.`,
        );
    }
    for (const sample of target.samples.filter(isVacuous)) {
      report.problems.push(
        `${TAG} the fixture "${sample.guards}" (${sample.path}) names no rule; give it a rule it must trip or one it must leave silent.`,
      );
    }
  }
  let checked = 0;
  const interrupted = (): void => {
    tidy(ledger);
    process.exit(130);
  };
  process.once("SIGINT", interrupted);
  process.once("SIGTERM", interrupted);
  try {
    for (const target of runnable) checked += exercise(target, ledger, report);
  } finally {
    tidy(ledger);
    process.off("SIGINT", interrupted);
    process.off("SIGTERM", interrupted);
  }
  const total = targets.reduce((sum, target) => sum + target.samples.length, 0);
  const firing = report.outcomes.reduce(
    (sum, { sample }) => sum + sample.fires.length,
    0,
  );
  const silent = report.outcomes.reduce(
    (sum, { sample }) => sum + sample.silent.length,
    0,
  );
  console.log(
    `${TAG} ${checked} of ${total} fixtures checked; ${firing} rule expectations still fire, ${silent} stay silent where they are off`,
  );
  for (const problem of report.problems) console.error(`\n${problem}`);
  const breaches = report.outcomes.filter(broken);
  for (const outcome of breaches) printBreach(outcome);
  if (breaches.length > 0) {
    console.error(
      `\n${breaches.length} invariant(s) are no longer enforced. A rule that stops firing keeps the codebase green by doing nothing; a rule that fires where it is off flags the code it exempts. How a rule, its sample and its config fit together: "Adding a rule" in docs/agents/lint.md.`,
    );
  }
  return report.problems.length > 0 || breaches.length > 0 ? 1 : 0;
}

process.exitCode = await main();
