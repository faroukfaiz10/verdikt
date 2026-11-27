import { segments } from "../../kit/paths.js";
import { labelClass } from "./class-label.js";

export const mapperToDomainReturnsConstruction = {
  id: "mapper-to-domain-returns-construction",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a mapper's toDomain to return the entity it builds directly, without touching it first.",
    },
    schema: [],
  },
  create(context) {
    const fileName = segments(context.filename).at(-1) ?? "";
    if (!fileName.endsWith(".mapper.ts")) return {};
    const visitorKeys = context.sourceCode.visitorKeys;

    function reportMissingConstruction(node, owner) {
      context.report({
        node,
        message: `${owner}.toDomain hands back something other than a freshly built entity. Return \`new Entity({...})\` or a static factory call such as \`Entity.rehydrate(...)\` straight away. ${explainRehydration()} Work out any other value in a local declared above the return.`,
      });
    }

    function reportBoundConstruction(statement, owner, instance) {
      context.report({
        node: statement,
        message: `${owner}.toDomain stores the built entity in '${instance}' and returns '${instance}' afterwards. Return the construction expression itself so no statement can sneak in between, and prepare other values in locals first.`,
      });
    }

    function reportTouch(touch, owner, instance) {
      context.report({
        node: touch.node,
        message: `${owner}.toDomain ${touch.verb} '${instance}' after building it. ${explainRehydration()} Compute the value in a local or pass it inline among the constructor props, then return the construction itself.`,
      });
    }

    function inspectBlockBody(body, owner) {
      const builtLocals = collectBuiltLocals(body, visitorKeys);
      for (const statement of collectOwnReturns(body, visitorKeys)) {
        if (statement.argument && isConstruction(statement.argument)) continue;
        const returned = stripTypeWrappers(statement.argument);
        if (
          returned?.type !== "Identifier" ||
          !builtLocals.has(returned.name)
        ) {
          reportMissingConstruction(statement, owner);
          continue;
        }
        const touches = findTouches(body, returned.name, visitorKeys);
        if (touches.length === 0) {
          reportBoundConstruction(statement, owner, returned.name);
          continue;
        }
        for (const touch of touches) reportTouch(touch, owner, returned.name);
      }
    }

    function auditToDomainBodies(classNode) {
      const owner = labelClass(classNode);
      const bodies = classNode.body.body
        .map((member) => readToDomainFunction(member)?.body)
        .filter(Boolean);
      for (const body of bodies) {
        if (body.type === "BlockStatement") inspectBlockBody(body, owner);
        else if (!isConstruction(body)) reportMissingConstruction(body, owner);
      }
    }

    return {
      ClassDeclaration: auditToDomainBodies,
      ClassExpression: auditToDomainBodies,
    };
  },
};

function explainRehydration() {
  return "toDomain rebuilds the entity exactly as it was stored, dates included. A business method called after construction changes it while it loads and can move its updatedAt, and the change is then written back on the following save as if a user had made it.";
}

function readToDomainFunction(member) {
  if (member.computed || member.key.type !== "Identifier") return undefined;
  if (member.key.name !== "toDomain") return undefined;
  if (member.type === "MethodDefinition") {
    return member.kind === "method" ? member.value : undefined;
  }
  if (member.type !== "PropertyDefinition") return undefined;
  const { value } = member;
  const holdsFunction =
    value?.type === "ArrowFunctionExpression" ||
    value?.type === "FunctionExpression";
  return holdsFunction ? value : undefined;
}

function isFunctionNode(node) {
  return (
    node?.type === "ArrowFunctionExpression" ||
    node?.type === "FunctionExpression" ||
    node?.type === "FunctionDeclaration"
  );
}

function isTypeWrapper(node) {
  switch (node.type) {
    case "ParenthesizedExpression":
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSNonNullExpression":
    case "TSTypeAssertion":
      return true;
    default:
      return false;
  }
}

function stripTypeWrappers(expression) {
  let current = expression;
  while (current && isTypeWrapper(current)) current = current.expression;
  return current;
}

function isConstruction(expression) {
  const node = stripTypeWrappers(expression);
  if (node?.type === "NewExpression") return namesPascalClass(node.callee);
  if (node?.type === "ConditionalExpression") {
    return isConstruction(node.consequent) && isConstruction(node.alternate);
  }
  if (node?.type !== "CallExpression") return false;
  const { callee } = node;
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    namesPascalClass(callee.object)
  );
}

function namesPascalClass(reference) {
  if (reference.type === "Identifier") return isPascalName(reference.name);
  if (reference.type !== "MemberExpression" || reference.computed) return false;
  return (
    reference.property.type === "Identifier" &&
    isPascalName(reference.property.name)
  );
}

function isPascalName(name) {
  const first = name[0];
  if (first === undefined || first < "A" || first > "Z") return false;
  return [...name].every(isAsciiLetterOrDigit);
}

function isAsciiLetterOrDigit(character) {
  return (
    (character >= "a" && character <= "z") ||
    (character >= "A" && character <= "Z") ||
    (character >= "0" && character <= "9")
  );
}

function listChildNodes(node, visitorKeys) {
  const children = [];
  for (const key of visitorKeys[node.type] ?? []) {
    for (const value of [node[key]].flat()) {
      if (typeof value?.type === "string") children.push(value);
    }
  }
  return children;
}

function collectOwnReturns(node, visitorKeys, found = []) {
  if (node.type === "ReturnStatement") found.push(node);
  for (const child of listChildNodes(node, visitorKeys)) {
    if (!isFunctionNode(child)) collectOwnReturns(child, visitorKeys, found);
  }
  return found;
}

function collectBuiltLocals(node, visitorKeys, names = new Set()) {
  if (
    node.type === "VariableDeclarator" &&
    node.id.type === "Identifier" &&
    node.init &&
    isConstruction(node.init)
  ) {
    names.add(node.id.name);
  }
  for (const child of listChildNodes(node, visitorKeys)) {
    collectBuiltLocals(child, visitorKeys, names);
  }
  return names;
}

function findTouches(node, instance, visitorKeys, found = []) {
  const verb = nameTouchOn(node, instance);
  if (verb) found.push({ node, verb });
  const children =
    node.type === "CallExpression" && verb
      ? node.arguments
      : listChildNodes(node, visitorKeys);
  for (const child of children) {
    findTouches(child, instance, visitorKeys, found);
  }
  return found;
}

function nameTouchOn(node, instance) {
  const reach = readTouchedPath(node);
  if (!reach || !startsAtInstance(reach.path, instance)) return undefined;
  return reach.verb;
}

function readTouchedPath(node) {
  if (node.type === "CallExpression") {
    return { path: node.callee, verb: "invokes a method of" };
  }
  if (node.type === "AssignmentExpression") {
    return { path: node.left, verb: "assigns into" };
  }
  if (node.type === "UpdateExpression") {
    return {
      path: node.argument,
      verb: "increments or decrements a field of",
    };
  }
  if (node.type === "UnaryExpression" && node.operator === "delete") {
    return { path: node.argument, verb: "deletes a field from" };
  }
  return undefined;
}

function startsAtInstance(expression, instance) {
  let target = stripTypeWrappers(expression);
  if (target?.type === "ChainExpression") target = target.expression;
  return (
    target?.type === "MemberExpression" && findChainRoot(target) === instance
  );
}

function findChainRoot(expression) {
  let current = expression;
  while (current) {
    switch (current.type) {
      case "Identifier":
        return current.name;
      case "MemberExpression":
        current = current.object;
        break;
      case "CallExpression":
        current = current.callee;
        break;
      case "ChainExpression":
        current = current.expression;
        break;
      default:
        if (!isTypeWrapper(current)) return undefined;
        current = current.expression;
    }
  }
  return undefined;
}
