export function stripTypeWrappers(expression) {
  let current = expression;
  while (current && typeWrapperKinds.has(current.type))
    current = current.expression;
  return current;
}

export function collectLoadTimeReferences(expressions) {
  const found = new Set();
  for (const expression of expressions) gatherReferences(expression, found);
  return found;
}

export function collectTypeofRoots(declaration) {
  const roots = new Set();
  const pending = [declaration];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node.type === "TSTypeQuery") {
      const root = readQualifiedRoot(node.exprName);
      if (root !== null) roots.add(root);
    }
    pending.push(...listChildNodes(node, onlyParentKey));
  }
  return roots;
}

const typeWrapperKinds = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
]);

const deferredFunctionKinds = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
]);

const typeOnlyKeys = new Set([
  "parent",
  "loc",
  "range",
  "start",
  "end",
  "typeAnnotation",
  "typeArguments",
  "typeParameters",
  "returnType",
  "superTypeArguments",
  "implements",
]);

const onlyParentKey = new Set(["parent"]);

function gatherReferences(node, found) {
  if (!isAstNode(node)) return;
  switch (node.type) {
    case "Identifier":
      found.add(node.name);
      break;
    case "ArrowFunctionExpression":
    case "FunctionExpression":
    case "JSXClosingElement":
      break;
    case "MemberExpression":
      gatherReferences(node.object, found);
      if (node.computed) gatherReferences(node.property, found);
      break;
    case "Property":
      gatherFromMember(node, true, found);
      break;
    case "MethodDefinition":
    case "TSAbstractMethodDefinition":
      gatherFromMember(node, false, found);
      break;
    case "PropertyDefinition":
    case "AccessorProperty":
      gatherFromMember(node, node.static, found);
      break;
    case "CallExpression":
    case "NewExpression":
      for (const invoked of [node.callee, ...node.arguments])
        gatherFromInvoked(invoked, found);
      break;
    case "JSXOpeningElement":
      gatherFromTagName(node.name, found);
      for (const attribute of node.attributes)
        gatherReferences(attribute, found);
      break;
    case "JSXAttribute":
      gatherReferences(node.value, found);
      break;
    default:
      gatherFromChildren(node, found);
  }
}

function gatherFromChildren(node, found) {
  if (isTypeNode(node)) return;
  for (const child of listChildNodes(node, typeOnlyKeys))
    gatherReferences(child, found);
}

function gatherFromMember(member, evaluatesValue, found) {
  if (member.computed) gatherReferences(member.key, found);
  if (evaluatesValue) gatherReferences(member.value, found);
}

function gatherFromInvoked(node, found) {
  const target = stripTypeWrappers(node);
  if (!deferredFunctionKinds.has(target?.type)) {
    gatherReferences(node, found);
    return;
  }
  for (const parameter of target.params) gatherReferences(parameter, found);
  gatherReferences(target.body, found);
}

function gatherFromTagName(tagName, found) {
  let root = tagName;
  while (root.type === "JSXMemberExpression") root = root.object;
  if (root.type === "JSXIdentifier") found.add(root.name);
}

function isTypeNode(node) {
  return node.type.startsWith("TS") && node.type.endsWith("Type");
}

function readQualifiedRoot(entityName) {
  let root = entityName;
  while (root?.type === "TSQualifiedName") root = root.left;
  return root?.type === "Identifier" ? root.name : null;
}

function listChildNodes(node, skippedKeys) {
  const children = [];
  for (const key of Object.keys(node)) {
    if (skippedKeys.has(key)) continue;
    const value = node[key];
    const candidates = Array.isArray(value) ? value : [value];
    for (const candidate of candidates)
      if (isAstNode(candidate)) children.push(candidate);
  }
  return children;
}

function isAstNode(value) {
  return typeof value?.type === "string" && typeof value === "object";
}
