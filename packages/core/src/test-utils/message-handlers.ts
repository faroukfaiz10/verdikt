import { access, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { INestApplicationContext } from "@nestjs/common";
import { ModulesContainer } from "@nestjs/core";
import { Command, CommandBus, Query, QueryBus } from "@nestjs/cqrs";

export interface MessageHandlerReport {
  checked: string[];
  missing: string[];
  misplaced: string[];
}

const modulesRoot = fileURLToPath(new URL("../modules/", import.meta.url));

const messageKinds = [
  {
    folder: "queries",
    suffix: "query",
    base: Query,
    bus: QueryBus,
    metadataKey: "__query__",
  },
  {
    folder: "commands",
    suffix: "command",
    base: Command,
    bus: CommandBus,
    metadataKey: "__command__",
  },
] as const;

function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

async function listFolders(directory: string): Promise<string[]> {
  if (!(await exists(directory))) {
    return [];
  }
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

async function exportsOf(file: string): Promise<unknown[]> {
  const loaded: unknown = await import(pathToFileURL(file).href);
  if (typeof loaded !== "object" || loaded === null) {
    return [];
  }
  return Object.keys(loaded).map((key): unknown => Reflect.get(loaded, key));
}

async function isMounted(
  context: string,
  mounted: ReadonlySet<unknown>,
): Promise<boolean> {
  const moduleFile = join(modulesRoot, context, `${context}.module.ts`);
  if (!(await exists(moduleFile))) {
    return false;
  }
  return (await exportsOf(moduleFile)).some((value) => mounted.has(value));
}

function handlersOf(bus: object): Map<unknown, unknown> {
  const handlers: unknown = Reflect.get(bus, "handlers");
  if (!(handlers instanceof Map)) {
    throw new TypeError(
      "the cqrs bus no longer keeps its handlers in a map; update this check",
    );
  }
  return handlers;
}

function isMessageClass(
  value: unknown,
  base: typeof Query | typeof Command,
): value is abstract new (...args: never[]) => unknown {
  return typeof value === "function" && value.prototype instanceof base;
}

async function listMessageFiles(context: string): Promise<string[]> {
  const files = await readdir(join(modulesRoot, context), { recursive: true });
  return files
    .map((file) => file.split("\\").join("/"))
    .filter((file) => /\.(query|command)\.ts$/.test(file));
}

function isInItsSlot(
  file: string,
  { folder, suffix }: { folder: string; suffix: string },
): boolean {
  const [inFolder, name, fileName, ...rest] = file.split("/");
  return (
    rest.length === 0 &&
    inFolder === folder &&
    fileName === `${name ?? ""}.${suffix}.ts`
  );
}

export async function reportMessageHandlers(
  app: INestApplicationContext,
): Promise<MessageHandlerReport> {
  const mounted = new Set<unknown>(
    [...app.get(ModulesContainer).values()].map((module) => module.metatype),
  );
  const report: MessageHandlerReport = {
    checked: [],
    missing: [],
    misplaced: [],
  };
  for (const context of await listFolders(modulesRoot)) {
    if (!(await isMounted(context, mounted))) {
      continue;
    }
    for (const file of await listMessageFiles(context)) {
      const kind = messageKinds.find(({ suffix }) =>
        file.endsWith(`.${suffix}.ts`),
      );
      if (kind === undefined) {
        continue;
      }
      if (!isInItsSlot(file, kind)) {
        report.misplaced.push(`${context}/${file}`);
      }
      const handlers = handlersOf(app.get(kind.bus));
      for (const value of await exportsOf(join(modulesRoot, context, file))) {
        if (!isMessageClass(value, kind.base)) {
          continue;
        }
        report.checked.push(value.name);
        const metadata: unknown = Reflect.getMetadata(kind.metadataKey, value);
        const id: unknown =
          typeof metadata === "object" && metadata !== null
            ? Reflect.get(metadata, "id")
            : null;
        if (!handlers.has(id)) {
          report.missing.push(value.name);
        }
      }
    }
  }
  return report;
}
