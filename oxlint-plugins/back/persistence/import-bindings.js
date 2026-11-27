export function collectImportBindings(program) {
  const bindings = new Map();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    const source = statement.source.value;
    for (const specifier of statement.specifiers) {
      bindings.set(specifier.local.name, describeSpecifier(specifier, source));
    }
  }
  return bindings;
}

export function resolveImportedName(expression, bindings) {
  const parts = expression ? spellDottedName(expression) : undefined;
  if (!parts) return undefined;
  const binding = bindings.get(parts[0]);
  if (!binding) return undefined;
  if (parts.length === 1) {
    return binding.form === "namespace"
      ? undefined
      : { source: binding.source, name: binding.imported };
  }
  return binding.form === "namespace"
    ? { source: binding.source, name: parts.at(-1) }
    : undefined;
}

export function comesFromDddLibrary(source, file) {
  return (
    source === `@repo/core/libs/ddd/${file}` ||
    source.endsWith(`/libs/ddd/${file}`)
  );
}

function describeSpecifier(specifier, source) {
  switch (specifier.type) {
    case "ImportNamespaceSpecifier":
      return { source, form: "namespace", imported: undefined };
    case "ImportDefaultSpecifier":
      return { source, form: "default", imported: "default" };
    default:
      return {
        source,
        form: "named",
        imported:
          specifier.imported.type === "Identifier"
            ? specifier.imported.name
            : specifier.imported.value,
      };
  }
}

function spellDottedName(node) {
  switch (node.type) {
    case "Identifier":
      return [node.name];
    case "TSQualifiedName":
      return appendSegment(spellDottedName(node.left), node.right);
    case "MemberExpression":
      return node.computed
        ? undefined
        : appendSegment(spellDottedName(node.object), node.property);
    default:
      return undefined;
  }
}

function appendSegment(head, tail) {
  if (!head || tail.type !== "Identifier") return undefined;
  return [...head, tail.name];
}
