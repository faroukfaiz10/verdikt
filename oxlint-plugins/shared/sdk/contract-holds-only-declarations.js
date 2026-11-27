import { locateContractFile, readChain } from "./sdk-file.js";

const builderRoots = new Set(["z", "oc"]);

export const contractHoldsOnlyDeclarations = {
  id: "contract-holds-only-declarations",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only exported zod schemas, oRPC contracts and z.infer types at the top of a *.contract.ts.",
    },
    schema: [],
    messages: {
      notADeclaration:
        "A contract file holds only `export const` zod schemas or oRPC contracts and `export type X = z.infer<typeof xSchema>`, because the UI and the host both load it and any logic here runs on both sides. Move this code to the host or to the client.",
      notConst:
        "Declare contract values with `export const`: a `let` or `var` contract can be reassigned, and the UI and the host would then disagree on the procedures they share.",
      notExported:
        "Export `{{name}}` or inline it: a contract file holds only what it shares with the UI and the host, never a private helper.",
      notASchemaOrContract:
        "`{{name}}` is neither a zod schema (`z.…`) nor an oRPC contract (`oc.…` or an object of them), so it computes something in a file the UI and the host both load. Build it from `z` or `oc` with literal arguments only.",
      notAnInferredType:
        "`{{name}}` must be written `z.infer<typeof {{schema}}>`: a hand-written type drifts from the schema that validates the data at runtime.",
    },
  },
  create(context) {
    if (locateContractFile(context.filename) === null) return {};
    return {
      Program(program) {
        const known = collectTopLevelNames(program);
        for (const statement of program.body)
          inspectStatement(context, statement, known);
      },
    };
  },
};

function inspectStatement(context, statement, known) {
  if (statement.type === "ImportDeclaration") return;
  if (statement.type === "VariableDeclaration") {
    for (const declarator of statement.declarations) {
      context.report({
        node: declarator,
        messageId: "notExported",
        data: { name: bindingName(declarator) },
      });
    }
    return;
  }
  const declaration =
    statement.type === "ExportNamedDeclaration" ? statement.declaration : null;
  if (declaration?.type === "VariableDeclaration") {
    inspectExportedVariables(context, declaration, known);
    return;
  }
  if (declaration?.type === "TSTypeAliasDeclaration") {
    inspectTypeAlias(context, declaration);
    return;
  }
  context.report({ node: statement, messageId: "notADeclaration" });
}

function inspectExportedVariables(context, declaration, known) {
  if (declaration.kind !== "const") {
    context.report({ node: declaration, messageId: "notConst" });
    return;
  }
  for (const declarator of declaration.declarations) {
    if (
      declarator.id.type === "Identifier" &&
      isSchemaOrContract(declarator.init, known)
    )
      continue;
    context.report({
      node: declarator,
      messageId: "notASchemaOrContract",
      data: { name: bindingName(declarator) },
    });
  }
}

function inspectTypeAlias(context, declaration) {
  if (isInferredFromSchema(declaration.typeAnnotation)) return;
  const name = declaration.id.name;
  context.report({
    node: declaration,
    messageId: "notAnInferredType",
    data: {
      name,
      schema: `${name.charAt(0).toLowerCase()}${name.slice(1)}Schema`,
    },
  });
}

function isInferredFromSchema(type) {
  if (type?.type !== "TSTypeReference") return false;
  const { typeName } = type;
  if (
    typeName?.type !== "TSQualifiedName" ||
    typeName.left.type !== "Identifier" ||
    typeName.left.name !== "z" ||
    typeName.right.name !== "infer"
  )
    return false;
  const parameters = (type.typeArguments ?? type.typeParameters)?.params ?? [];
  return parameters.length === 1 && parameters[0].type === "TSTypeQuery";
}

function isSchemaOrContract(node, known) {
  if (node === null || node === undefined) return false;
  if (node.type === "ObjectExpression") return isContractObject(node, known);
  return isBuilderChain(node, known);
}

function isContractObject(node, known) {
  return node.properties.every(
    (property) =>
      property.type === "Property" &&
      !property.computed &&
      !property.method &&
      property.kind === "init" &&
      isContractEntry(property.value, known),
  );
}

function isContractEntry(node, known) {
  if (node.type === "ObjectExpression") return isContractObject(node, known);
  const chain = readChain(node);
  if (chain.root === "oc") return isBuilderChain(node, known);
  return node.type === "Identifier" && known.has(node.name);
}

function isBuilderChain(node, known) {
  const chain = readChain(node);
  if (chain.root === null) return false;
  if (!builderRoots.has(chain.root) && !known.has(chain.root)) return false;
  return chain.calls.every((call) =>
    call.arguments.every((argument) => isLiteralArgument(argument, known)),
  );
}

function isLiteralArgument(node, known) {
  switch (node.type) {
    case "Literal":
      return true;
    case "Identifier":
      return node.name === "undefined" || known.has(node.name);
    case "TemplateLiteral":
      return node.expressions.length === 0;
    case "UnaryExpression":
      return node.operator === "-" && node.argument.type === "Literal";
    case "ArrayExpression":
      return node.elements.every(
        (element) => element !== null && isLiteralArgument(element, known),
      );
    case "ObjectExpression":
      return node.properties.every(
        (property) =>
          property.type === "Property" &&
          !property.computed &&
          !property.method &&
          property.kind === "init" &&
          isLiteralArgument(property.value, known),
      );
    default:
      return isBuilderChain(node, known);
  }
}

function collectTopLevelNames(program) {
  const names = new Set();
  for (const statement of program.body) {
    if (statement.type === "ImportDeclaration") {
      for (const specifier of statement.specifiers)
        names.add(specifier.local.name);
      continue;
    }
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === "Identifier") names.add(declarator.id.name);
    }
  }
  return names;
}

function bindingName(declarator) {
  return declarator.id.type === "Identifier"
    ? declarator.id.name
    : "this binding";
}
