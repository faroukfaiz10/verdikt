const signatureNodeTypes = new Set([
  "TSFunctionType",
  "TSConstructorType",
  "TSMethodSignature",
  "TSCallSignatureDeclaration",
  "TSConstructSignatureDeclaration",
]);

export function collectExportedClasses(program) {
  return program.body
    .filter(
      (statement) =>
        statement.type === "ExportNamedDeclaration" ||
        statement.type === "ExportDefaultDeclaration",
    )
    .map((statement) => statement.declaration)
    .filter((declaration) => declaration?.type === "ClassDeclaration");
}

export function collectPropsDeclarations(program) {
  return program.body
    .map((statement) =>
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement,
    )
    .filter(
      (declaration) =>
        (declaration?.type === "TSTypeAliasDeclaration" ||
          declaration?.type === "TSInterfaceDeclaration") &&
        declaration.id.name.endsWith("Props"),
    );
}

export function mapImportedNamesToSources(program) {
  const sourceByName = new Map();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers)
      sourceByName.set(specifier.local.name, statement.source.value);
  }
  return sourceByName;
}

export function collectFieldTypeNames(declaration) {
  const names = new Set();
  const shape =
    declaration.type === "TSInterfaceDeclaration"
      ? declaration.body
      : declaration.typeAnnotation;
  gatherReferencedNames(declaration.typeParameters, names);
  gatherReferencedNames(shape, names);
  return names;
}

export function readBareBaseClassName(classNode) {
  const base = classNode.superClass;
  return base?.type === "Identifier" ? base.name : null;
}

export function readPropsArgumentName(classNode) {
  const firstArgument = classNode.superTypeArguments?.params?.[0];
  if (
    firstArgument?.type !== "TSTypeReference" ||
    firstArgument.typeName.type !== "Identifier"
  )
    return null;
  return firstArgument.typeName.name;
}

function gatherReferencedNames(node, names) {
  if (Array.isArray(node)) {
    node.forEach((item) => gatherReferencedNames(item, names));
    return;
  }
  if (typeof node?.type !== "string" || signatureNodeTypes.has(node.type))
    return;
  if (node.type === "TSTypeReference" && node.typeName.type === "Identifier")
    names.add(node.typeName.name);
  for (const [key, child] of Object.entries(node)) {
    if (key !== "parent" && child !== null && typeof child === "object")
      gatherReferencedNames(child, names);
  }
}
