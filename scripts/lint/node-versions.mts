import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

import {
  type JsonObject,
  objectField,
  parseJsonObject,
  stringField,
} from "../lib/json.mts";

const NAME = "node-versions";
const WORKSPACE_ROOTS = ["apps", "packages"];
const ELECTRON_HOST = "apps/desktop";
const FROM_NODE = /^\s*FROM\s+(?:--\S+\s+)*node:([^\s@]+)/i;
const TSDOWN_TARGET = /target:\s*["']node(\d+)["']/g;

type Finding = {
  source: string;
  version: string;
  precision: "exact" | "major";
};

function readManifest(dir: string): JsonObject {
  const path = join(dir, "package.json");
  return parseJsonObject(readFileSync(path, "utf8"), path);
}

function declaredDependency(manifest: JsonObject, name: string): string | null {
  return (
    stringField(objectField(manifest, "dependencies"), name) ??
    stringField(objectField(manifest, "devDependencies"), name)
  );
}

function installedVersion(path: string): string {
  return (
    stringField(parseJsonObject(readFileSync(path, "utf8"), path), "version") ??
    ""
  );
}

const major = (version: string): string => version.split(".")[0] ?? "";

function workspaceDirs(): string[] {
  return [
    ".",
    ...WORKSPACE_ROOTS.filter((root) => existsSync(root)).flatMap((root) =>
      readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(root, entry.name))
        .filter((dir) => existsSync(join(dir, "package.json"))),
    ),
  ];
}

function pinnedRuntime(): string {
  const runtime = objectField(
    objectField(readManifest("."), "devEngines"),
    "runtime",
  );
  const version = stringField(runtime, "version");
  if (stringField(runtime, "name") !== "node" || !version)
    throw new Error(
      `${NAME}: package.json has no devEngines.runtime for node with a version`,
    );
  return version;
}

function dockerImages(): Finding[] {
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => /(^|\/)Dockerfile[^/]*$/.test(path) && existsSync(path));
  return files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, index) => {
        const tag = FROM_NODE.exec(line)?.[1];
        if (tag === undefined) return [];
        return [
          {
            source: `${file}:${index + 1} (FROM node:${tag})`,
            version: tag.split("-")[0] ?? tag,
            precision: "exact" as const,
          },
        ];
      }),
  );
}

function tsdownTargets(): Finding[] {
  return workspaceDirs()
    .map((dir) => join(dir, "tsdown.config.ts"))
    .filter((file) => existsSync(file))
    .flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(TSDOWN_TARGET)].map((match) => ({
        source: `${file} (target node${match[1]})`,
        version: match[1] ?? "",
        precision: "major" as const,
      })),
    );
}

function nodeTypes(): Finding[] {
  return workspaceDirs().flatMap((dir) => {
    if (declaredDependency(readManifest(dir), "@types/node") === null) {
      return [];
    }
    const installed = installedVersion(
      createRequire(resolve(dir, "package.json")).resolve(
        "@types/node/package.json",
      ),
    );
    return [
      {
        source: `${join(dir, "package.json")} (@types/node ${installed})`,
        version: major(installed),
        precision: "major" as const,
      },
    ];
  });
}

function electronRuntime(): Finding[] {
  if (!existsSync(join(ELECTRON_HOST, "package.json"))) return [];
  if (declaredDependency(readManifest(ELECTRON_HOST), "electron") === null) {
    return [];
  }
  const requireFromHost = createRequire(resolve(ELECTRON_HOST, "package.json"));
  const electron = installedVersion(
    requireFromHost.resolve("electron/package.json"),
  );
  const binary: unknown = requireFromHost("electron");
  if (typeof binary !== "string")
    throw new Error(`${NAME}: cannot resolve the Electron binary`);
  const result = spawnSync(binary, ["-p", "process.versions.node"], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    encoding: "utf8",
    timeout: 20_000,
  });
  if (result.status !== 0)
    throw new Error(
      `${NAME}: Electron ${electron} did not report its Node version:\n${result.stdout}\n${result.stderr}`,
    );
  return [
    {
      source: `electron ${electron} in ${ELECTRON_HOST}`,
      version: result.stdout.trim(),
      precision: "exact",
    },
  ];
}

const pinned = pinnedRuntime();
const findings = [
  ...electronRuntime(),
  ...dockerImages(),
  ...tsdownTargets(),
  ...nodeTypes(),
];
const disagreeing = findings.filter(({ version, precision }) =>
  precision === "exact" ? version !== pinned : version !== major(pinned),
);

console.log(
  `${NAME}: ${findings.length} Node version(s) checked against devEngines.runtime ${pinned}`,
);
for (const { source, version, precision } of disagreeing) {
  console.error(
    `${source}: Node ${version} disagrees with devEngines.runtime ${pinned}${precision === "major" ? ` (major ${major(pinned)})` : ""}`,
  );
}
if (disagreeing.length > 0) {
  console.error(
    `\n${NAME}: ${disagreeing.length} Node version(s) disagree. The Node that Electron embeds is the one the desktop runs: set devEngines.runtime.version in package.json to it, then match every FROM node:<version>, tsdown target and @types/node major.`,
  );
  process.exitCode = 1;
}
