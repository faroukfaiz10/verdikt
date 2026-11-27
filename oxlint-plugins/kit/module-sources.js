import { readStringLiteral } from "./ast.js";

function readModuleSource(node) {
  switch (node.type) {
    case "ImportDeclaration":
    case "ExportAllDeclaration":
      return node.source.value;
    case "ExportNamedDeclaration":
      return node.source === null ? null : node.source.value;
    case "ImportExpression":
      return readStringLiteral(node.source);
    case "TSImportType":
      return readImportTypeSource(node);
    case "TSExternalModuleReference":
      return readStringLiteral(node.expression);
    case "CallExpression":
      return node.callee.type === "Identifier" && node.callee.name === "require"
        ? readStringLiteral(node.arguments[0])
        : null;
    default:
      return null;
  }
}

export function moduleSourceVisitors(onSource) {
  const visit = (node) => {
    const source = readModuleSource(node);
    if (typeof source === "string") onSource(node, source);
  };
  return {
    ImportDeclaration: visit,
    ExportNamedDeclaration: visit,
    ExportAllDeclaration: visit,
    ImportExpression: visit,
    TSImportType: visit,
    TSExternalModuleReference: visit,
    CallExpression: visit,
  };
}

function readImportTypeSource(node) {
  const argument = node.source ?? node.argument;
  if (argument?.type === "Literal") return argument.value;
  if (argument?.type === "TSLiteralType" && argument.literal.type === "Literal")
    return argument.literal.value;
  return null;
}
