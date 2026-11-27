import { lookUpBinding } from "./binding-lookup.js";

export const noLeakedConditionalRendering = {
  id: "no-leaked-conditional-rendering",
  meta: {
    type: "problem",
    fixable: "code",
    docs: {
      description:
        "Guards in front of && in JSX children must be booleans, not numbers or strings.",
    },
    schema: [],
    messages: {
      count:
        "The guard before `&&` is a count, not a boolean. When it holds 0, React prints that 0 where the element was meant to go, which is how an empty list ends up showing a lone digit. React draws nothing solely for `false`, `null` or `undefined`. Write the comparison out: '{{replacement}} && ...'.",
      numberOrString:
        "The guard before `&&` is a number or a string, not a boolean. When it is 0, NaN or an empty string, React puts that value where the element was meant to go: digits appear as text, and an empty string still leaves a text node behind. React draws nothing solely for `false`, `null` or `undefined`. Write the comparison out: '{{replacement}} && ...'.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    return {
      JSXExpressionContainer(container) {
        if (!sitsBetweenTags(container)) return;
        for (const { guard, kind } of findLeakingGuards(
          container.expression,
          sourceCode,
        )) {
          const { range, replacement } = planExplicitGuard(
            guard,
            kind,
            sourceCode,
          );
          context.report({
            node: guard,
            messageId: kind,
            data: { replacement },
            fix: (fixer) => fixer.replaceTextRange(range, replacement),
          });
        }
      },
    };
  },
};

const typeOnlyWrappers = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
]);
const textualGlobals = new Set(["Number", "parseInt", "parseFloat", "String"]);
const textualMethods = new Set([
  "charCodeAt",
  "codePointAt",
  "getTime",
  "indexOf",
  "lastIndexOf",
  "search",
]);
const arithmeticOperators = new Set(["-", "*", "/", "%", "**", "+"]);
const signOperators = new Set(["+", "-", "~"]);
const sizeProperties = new Set(["length", "size"]);

const guardKindByType = {
  Literal: (node) => classifyLiteral(node),
  TemplateLiteral: () => "numberOrString",
  UpdateExpression: () => "numberOrString",
  MemberExpression: (node) =>
    sizeProperties.has(readPlainProperty(node)) ? "count" : null,
  CallExpression: (node) => classifyCall(node),
  UnaryExpression: (node) =>
    signOperators.has(node.operator) ? "numberOrString" : null,
  BinaryExpression: (node) =>
    arithmeticOperators.has(node.operator) ? "numberOrString" : null,
  SequenceExpression: (node, sourceCode, seen) =>
    classifyGuard(node.expressions.at(-1), sourceCode, seen),
  LogicalExpression: (node, sourceCode, seen) =>
    classifyFallback(node, sourceCode, seen),
  Identifier: (node, sourceCode, seen) =>
    classifyConstAlias(node, sourceCode, seen),
};

function sitsBetweenTags(container) {
  const holder = container.parent?.type;
  return (
    (holder === "JSXElement" || holder === "JSXFragment") &&
    container.expression.type !== "JSXEmptyExpression"
  );
}

function* findLeakingGuards(expression, sourceCode) {
  const rendered = peelWrappers(expression);
  if (rendered.type === "ConditionalExpression") {
    yield* findLeakingGuards(rendered.consequent, sourceCode);
    yield* findLeakingGuards(rendered.alternate, sourceCode);
    return;
  }
  if (!isAndChain(rendered)) return;
  const operands = splitAndChain(rendered);
  const last = operands.pop();
  for (const guard of operands) {
    const kind = classifyGuard(guard, sourceCode, new Set());
    if (kind !== null) yield { guard, kind };
  }
  yield* findLeakingGuards(last, sourceCode);
}

function peelWrappers(node) {
  let inner = node;
  while (typeOnlyWrappers.has(inner.type) || inner.type === "ChainExpression") {
    inner = inner.expression;
  }
  return inner;
}

function isAndChain(node) {
  return node.type === "LogicalExpression" && node.operator === "&&";
}

function splitAndChain(node) {
  const inner = peelWrappers(node);
  if (!isAndChain(inner)) return [node];
  return [...splitAndChain(inner.left), inner.right];
}

function classifyGuard(node, sourceCode, seen) {
  let inner = node;
  let throughOptionalChain = false;
  while (typeOnlyWrappers.has(inner.type) || inner.type === "ChainExpression") {
    throughOptionalChain ||= inner.type === "ChainExpression";
    inner = inner.expression;
  }
  const kind = guardKindByType[inner.type]?.(inner, sourceCode, seen) ?? null;
  return throughOptionalChain && kind === "count" ? "numberOrString" : kind;
}

function classifyLiteral(literal) {
  if (typeof literal.bigint === "string") return "numberOrString";
  switch (typeof literal.value) {
    case "string":
    case "bigint":
      return "numberOrString";
    case "number":
      return Number.isInteger(literal.value) && literal.value >= 0
        ? "count"
        : "numberOrString";
    case "boolean":
    case "function":
    case "object":
    case "symbol":
    case "undefined":
    default:
      return null;
  }
}

function classifyCall(call) {
  const callee = peelWrappers(call.callee);
  const textual =
    callee.type === "Identifier"
      ? textualGlobals.has(callee.name)
      : callee.type === "MemberExpression" &&
        textualMethods.has(readPlainProperty(callee));
  return textual ? "numberOrString" : null;
}

function classifyFallback(node, sourceCode, seen) {
  if (node.operator === "&&") return null;
  const sideKinds = [node.left, node.right].map((side) =>
    isAndChain(peelWrappers(side))
      ? null
      : classifyGuard(side, sourceCode, seen),
  );
  if (sideKinds.includes("numberOrString")) return "numberOrString";
  return sideKinds.find((kind) => kind !== null) ?? null;
}

function classifyConstAlias(identifier, sourceCode, seen) {
  const variable = lookUpBinding(
    sourceCode.getScope(identifier),
    identifier.name,
  );
  if (variable === null || seen.has(variable)) return null;
  const initializer = readConstInitializer(variable);
  if (initializer === null) return null;
  seen.add(variable);
  const kind = classifyGuard(initializer, sourceCode, seen);
  seen.delete(variable);
  return kind;
}

function readPlainProperty(member) {
  if (member.computed || member.property.type !== "Identifier") return null;
  return member.property.name;
}

function readConstInitializer(variable) {
  const [definition, ...redeclarations] = variable.defs;
  const plainConst =
    redeclarations.length === 0 &&
    definition?.type === "Variable" &&
    definition.parent?.kind === "const" &&
    definition.node.id.type === "Identifier";
  return plainConst ? (definition.node.init ?? null) : null;
}

function planExplicitGuard(guard, kind, sourceCode) {
  let bare = guard;
  while (bare.type === "ParenthesizedExpression") bare = bare.expression;
  const text = sourceCode.getText(bare);
  const isFallback = peelWrappers(bare).type === "LogicalExpression";
  if (kind === "numberOrString") {
    return {
      range: isFallback ? spanWithParentheses(bare, sourceCode) : spanOf(bare),
      replacement: `Boolean(${text})`,
    };
  }
  return isFallback
    ? {
        range: spanWithParentheses(bare, sourceCode),
        replacement: `(${text}) > 0`,
      }
    : { range: spanOf(bare), replacement: `${text} > 0` };
}

function spanWithParentheses(node, sourceCode) {
  let first = sourceCode.getFirstToken(node);
  let last = sourceCode.getLastToken(node);
  while (
    isPunctuator(sourceCode.getTokenBefore(first), "(") &&
    isPunctuator(sourceCode.getTokenAfter(last), ")")
  ) {
    first = sourceCode.getTokenBefore(first);
    last = sourceCode.getTokenAfter(last);
  }
  return [spanOf(first)[0], spanOf(last)[1]];
}

function isPunctuator(token, value) {
  return token?.type === "Punctuator" && token.value === value;
}

function spanOf(nodeOrToken) {
  return nodeOrToken.range
    ? [nodeOrToken.range[0], nodeOrToken.range[1]]
    : [nodeOrToken.start, nodeOrToken.end];
}
