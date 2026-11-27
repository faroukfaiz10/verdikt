import { segments } from "../../kit/paths.js";

export const adapterImplementsItsPort = {
  id: "adapter-implements-its-port",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each non-abstract class in an adapters/<capability>/ file to fulfil one of the ports that live beside it in that capability.",
    },
    schema: [],
  },
  create(context) {
    const placement = locateAdapterFile(context.filename);
    if (placement === null) return {};
    const fromCapabilityPorts = buildCapabilityPortTest(placement);
    let bindings = { byName: new Map(), byNamespace: new Map() };
    return {
      Program(program) {
        bindings = indexImportBindings(program);
      },
      ClassDeclaration(node) {
        if (
          node.abstract ||
          implementsCapabilityPort(node, bindings, fromCapabilityPorts)
        )
          return;
        context.report({
          node: node.id ?? node,
          message: explainMissingPort(
            node.id?.name ?? "(unnamed default class)",
            placement.capability,
          ),
        });
      },
    };
  },
};

function locateAdapterFile(filename) {
  const parts = segments(filename);
  const [adaptersFolder, capability, fileName] = parts.slice(-3);
  if (
    parts.length < 3 ||
    adaptersFolder !== "adapters" ||
    !fileName.endsWith(".adapter.ts")
  )
    return null;
  const modulesIndex = parts.indexOf("modules");
  const moduleName = modulesIndex === -1 ? parts[0] : parts[modulesIndex + 1];
  return { moduleName, capability };
}

function indexImportBindings(program) {
  const byName = new Map();
  const byNamespace = new Map();
  const imports = program.body.filter(
    (statement) => statement.type === "ImportDeclaration",
  );
  for (const declaration of imports) {
    for (const specifier of declaration.specifiers) {
      const table =
        specifier.type === "ImportNamespaceSpecifier" ? byNamespace : byName;
      table.set(specifier.local.name, declaration.source.value);
    }
  }
  return { byName, byNamespace };
}

function implementsCapabilityPort(classNode, bindings, fromCapabilityPorts) {
  return (classNode.implements ?? [])
    .map((clause) => resolveClauseSource(clause.expression, bindings))
    .some((source) => source !== undefined && fromCapabilityPorts(source));
}

function resolveClauseSource(reference, bindings) {
  let current = reference;
  let throughNamespace = false;
  while (
    current?.type === "TSQualifiedName" ||
    (current?.type === "MemberExpression" && !current.computed)
  ) {
    throughNamespace = true;
    current =
      current.type === "TSQualifiedName" ? current.left : current.object;
  }
  if (current?.type !== "Identifier") return undefined;
  return (throughNamespace ? bindings.byNamespace : bindings.byName).get(
    current.name,
  );
}

function buildCapabilityPortTest({ moduleName, capability }) {
  const capabilityFolder = `/modules/${moduleName}/adapters/${capability}/`;
  return (source) =>
    source.endsWith(".port") &&
    (pointsToSiblingFile(source) || source.includes(capabilityFolder));
}

function pointsToSiblingFile(source) {
  const [dot, fileName, ...rest] = source.split("/");
  return dot === "." && rest.length === 0 && fileName.length > ".port".length;
}

function explainMissingPort(className, capability) {
  const folder = `adapters/${capability}/`;
  return `Class ${className} is an adapter in ${folder}, yet none of its implements entries comes from that capability's ports. Have it implement the interface declared in ${capability}.port.ts (any other *.port.ts file of ${folder} works too): a port is the contract that keeps the adapter replaceable and aligned with what the domain needs.`;
}
