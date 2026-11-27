import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { segments } from "../../kit/paths.js";

const fakePrefixes = ["fake-", "in-memory-"];
const adapterEnding = ".adapter.ts";
const implementsClause = /\bclass\s+[\w$]+[^{]*?\bimplements\s+([^{]+)\{/g;

export const realAdapterHasAFake = {
  id: "real-adapter-has-a-fake",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every port a real adapter of adapters/<capability>/ implements to be implemented as well by a fake-* or in-memory-* adapter of the same folder.",
    },
    schema: [],
  },
  create(context) {
    const placement = locateRealAdapter(context.filename);
    if (placement === null) return {};
    let portNames = new Map();
    return {
      Program(program) {
        portNames = indexCapabilityPortImports(program, placement.capability);
      },
      ClassDeclaration(node) {
        if (node.abstract) return;
        const ports = implementedPorts(node, portNames);
        if (ports.length === 0) return;
        const faked = readFakedPorts(placement.directory);
        const missing = ports.filter((port) => !faked.has(port));
        if (missing.length === 0) return;
        context.report({
          node: node.id ?? node,
          message: explainMissingFake(
            node.id?.name ?? "(unnamed default class)",
            placement.capability,
            missing,
          ),
        });
      },
    };
  },
};

function locateRealAdapter(filename) {
  const parts = segments(filename);
  if (parts.length < 3) return null;
  const [adaptersFolder, capability, fileName] = parts.slice(-3);
  if (adaptersFolder !== "adapters" || !fileName.endsWith(adapterEnding))
    return null;
  if (fakePrefixes.some((prefix) => fileName.startsWith(prefix))) return null;
  return { capability, directory: dirname(filename) };
}

function indexCapabilityPortImports(program, capability) {
  const names = new Map();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    if (!isCapabilityPort(statement.source.value, capability)) continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type !== "ImportSpecifier") continue;
      const imported =
        specifier.imported.type === "Identifier"
          ? specifier.imported.name
          : specifier.imported.value;
      names.set(specifier.local.name, imported);
    }
  }
  return names;
}

function isCapabilityPort(source, capability) {
  if (typeof source !== "string" || !source.endsWith(".port")) return false;
  const [dot, fileName, ...rest] = source.split("/");
  const sibling = dot === "." && rest.length === 0 && fileName !== undefined;
  return sibling || source.includes(`/adapters/${capability}/`);
}

function implementedPorts(classNode, portNames) {
  return (classNode.implements ?? [])
    .map((clause) => clause.expression)
    .filter((expression) => expression?.type === "Identifier")
    .map((expression) => portNames.get(expression.name))
    .filter((name) => name !== undefined);
}

function readFakedPorts(directory) {
  const faked = new Set();
  for (const fileName of listFakeAdapters(directory)) {
    const text = readFileSync(join(directory, fileName), "utf8");
    for (const [, clause = ""] of text.matchAll(implementsClause)) {
      for (const name of clause.split(",")) {
        const port = name.trim().split(".").at(-1)?.split("<")[0]?.trim();
        if (port) faked.add(port);
      }
    }
  }
  return faked;
}

function listFakeAdapters(directory) {
  try {
    return readdirSync(directory).filter(
      (fileName) =>
        fileName.endsWith(adapterEnding) &&
        fakePrefixes.some((prefix) => fileName.startsWith(prefix)),
    );
  } catch {
    return [];
  }
}

function explainMissingFake(className, capability, ports) {
  const folder = `adapters/${capability}/`;
  const list = ports.map((port) => `\`${port}\``).join(", ");
  return `Class ${className} is a real adapter of ${folder}, yet no \`fake-*.adapter.ts\` or \`in-memory-*.adapter.ts\` of that folder implements ${list}. \`VERDIKT_HOST_ADAPTERS=fake\`, which the e2e suites and work without a Claude account rely on, needs a fake for every port, and a port without one breaks that mode silently. Add a fake adapter beside it that implements ${list}, and bind it in the module's fake branch.`;
}
