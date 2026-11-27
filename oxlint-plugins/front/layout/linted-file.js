import { toPosix } from "../../kit/paths.js";

export function readLintedPath(context) {
  return toPosix(context.filename ?? "");
}

export function watchModuleSpecifiers(
  onLiteral,
  { includeTypeImports = false } = {},
) {
  const forwardSource = (node) => forwardStringLiteral(node.source, onLiteral);
  const visitors = {};
  for (const nodeType of [
    "ImportDeclaration",
    "ImportExpression",
    "ExportNamedDeclaration",
    "ExportAllDeclaration",
  ]) {
    visitors[nodeType] = forwardSource;
  }
  if (includeTypeImports) {
    visitors.TSImportType = (node) =>
      forwardStringLiteral(
        [node.source, unwrapTypeLiteral(node.argument)].find(isStringLiteral),
        onLiteral,
      );
  }
  return visitors;
}

function unwrapTypeLiteral(argument) {
  return argument?.type === "TSLiteralType" ? argument.literal : argument;
}

function forwardStringLiteral(node, onLiteral) {
  if (isStringLiteral(node)) onLiteral(node);
}

function isStringLiteral(node) {
  return node?.type === "Literal" && typeof node.value === "string";
}
