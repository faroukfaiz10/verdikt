export function readStaticKey(member) {
  if (!member.computed && member.property.type === "Identifier")
    return member.property.name;
  return member.computed ? readStringLiteral(member.property) : null;
}

export function readStringLiteral(node) {
  if (node?.type === "Literal" && typeof node.value === "string")
    return node.value;
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0)
    return node.quasis[0].value.cooked;
  return null;
}

export function readName(node) {
  return node.type === "Identifier" ? node.name : node.value;
}

export function isProcess(node) {
  if (node?.type === "Identifier") return node.name === "process";
  return (
    node?.type === "MemberExpression" &&
    node.object.type === "Identifier" &&
    node.object.name === "globalThis" &&
    readStaticKey(node) === "process"
  );
}

export function isProcessKill(node) {
  return (
    node?.type === "MemberExpression" &&
    isProcess(node.object) &&
    readStaticKey(node) === "kill"
  );
}
