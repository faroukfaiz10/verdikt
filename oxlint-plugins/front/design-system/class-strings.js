export function visitClassStrings(featuresOf, onClassSet) {
  const evaluate = createClassEvaluator(featuresOf);
  const seen = new Set();
  const inspect = (node) => {
    const root = findClassRoot(node);
    if (root === null || seen.has(root.node)) return;
    seen.add(root.node);
    onClassSet(root.node, evaluate(root.node, root.compose));
  };
  return {
    Literal(node) {
      if (typeof node.value === "string") inspect(node);
    },
    TemplateLiteral: inspect,
    CallExpression(node) {
      if (builderKind(node)) inspect(node);
    },
  };
}

export function reportedNode(parts, fallback) {
  const [first] = parts;
  return parts.every((part) => part.node === first.node)
    ? first.node
    : fallback;
}

export function splitClassTokens(text) {
  return text.split(/\s+/).filter((token) => token !== "");
}

function unprefixedTokens(tokens) {
  return tokens
    .filter((token) => !hasVariantPrefix(token))
    .map((token) => token.replace(/^!|!$/g, ""));
}

function hasVariantPrefix(token) {
  let depth = 0;
  for (const character of token) {
    if (character === "[" || character === "(") depth += 1;
    if (character === "]" || character === ")") depth -= 1;
    if (character === ":" && depth === 0) return true;
  }
  return false;
}

const joiningHelperNames = new Set([
  "cn",
  "clsx",
  "cx",
  "classNames",
  "classnames",
  "twMerge",
  "twJoin",
]);

const variantBuilderNames = new Set(["cva", "tv"]);

const variantsCallName = /^[a-z]\w*Variants$/;

const classKeyName = /^(?:class|className|\w+ClassName)$/;

const wrappers = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
]);

function builderKind(node) {
  if (node?.type !== "CallExpression" || node.callee.type !== "Identifier")
    return null;
  const { name } = node.callee;
  if (joiningHelperNames.has(name)) return "join";
  if (variantBuilderNames.has(name)) return "variants";
  if (variantsCallName.test(name)) return "variants-call";
  return null;
}

function findClassRoot(start) {
  let node = start;
  let found = builderKind(start) ? start : null;
  for (let parent = node.parent; parent; parent = node.parent) {
    if (isTransparent(parent, node)) {
      node = parent;
      continue;
    }
    if (parent.type === "CallExpression" && parent.arguments.includes(node)) {
      if (!builderKind(parent)) break;
      node = parent;
      found = parent;
      continue;
    }
    if (
      parent.type === "Property" &&
      parent.value === node &&
      parent.parent?.type === "ObjectExpression"
    ) {
      if (found === null && isClassKey(parent)) found = node;
      node = parent.parent;
      continue;
    }
    if (parent.type === "JSXAttribute") {
      if (isClassAttribute(parent)) return { node: parent, compose: true };
      break;
    }
    if (isRootContext(parent, node)) return { node, compose: false };
    break;
  }
  return found === null ? null : { node: found, compose: true };
}

function isTransparent(parent, node) {
  switch (parent.type) {
    case "ConditionalExpression":
      return parent.test !== node;
    case "LogicalExpression":
    case "ArrayExpression":
    case "TemplateLiteral":
    case "JSXExpressionContainer":
      return true;
    default:
      return wrappers.has(parent.type);
  }
}

function isRootContext(parent, node) {
  switch (parent.type) {
    case "VariableDeclarator":
      return parent.init === node;
    case "ArrowFunctionExpression":
      return parent.body === node;
    case "AssignmentExpression":
    case "AssignmentPattern":
      return parent.right === node;
    case "PropertyDefinition":
      return parent.value === node;
    case "ReturnStatement":
    case "ExportDefaultDeclaration":
      return true;
    default:
      return false;
  }
}

function isClassAttribute(attribute) {
  return (
    attribute.name.type === "JSXIdentifier" &&
    classKeyName.test(attribute.name.name)
  );
}

function keyName(property) {
  if (property.type !== "Property" || property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  return property.key.type === "Literal" &&
    typeof property.key.value === "string"
    ? property.key.value
    : null;
}

function isClassKey(property) {
  const name = keyName(property);
  return name !== null && classKeyName.test(name);
}

function createClassEvaluator(featuresOf) {
  const empty = { mask: 0, reps: {} };

  const fromTokens = (tokens, node) => {
    let mask = 0;
    const reps = {};
    for (const token of unprefixedTokens(tokens)) {
      const features = featuresOf(token);
      for (let bit = 1; bit <= features; bit <<= 1) {
        if ((features & bit) === 0 || reps[bit]) continue;
        reps[bit] = { token, node };
        mask |= bit;
      }
    }
    return { mask, reps };
  };

  const keepMaximal = (alternatives) => {
    const kept = [];
    for (const candidate of alternatives) {
      if (kept.some((other) => (candidate.mask & ~other.mask) === 0)) continue;
      for (let index = kept.length - 1; index >= 0; index -= 1) {
        if ((kept[index].mask & ~candidate.mask) === 0) kept.splice(index, 1);
      }
      kept.push(candidate);
    }
    return kept.length === 0 ? [empty] : kept;
  };

  const union = (lists) => keepMaximal(lists.flat());

  const combine = (lists) =>
    lists.reduce(
      (combined, options) =>
        keepMaximal(
          combined.flatMap((left) =>
            options.map((right) => ({
              mask: left.mask | right.mask,
              reps: { ...right.reps, ...left.reps },
            })),
          ),
        ),
      [empty],
    );

  const objectKeys = (object, node) =>
    fromTokens(
      object.properties.flatMap((property) => {
        const name = keyName(property);
        return name === null ? [] : splitClassTokens(name);
      }),
      node,
    );

  const option = (value) =>
    value.type === "ObjectExpression"
      ? union(propertyValues(value).map((slot) => evaluate(slot, true)))
      : evaluate(value, true);

  const variantsConfig = (config) => {
    const parts = [];
    const slots = [];
    for (const property of config.properties) {
      const name = keyName(property);
      const { value } = property;
      if (name === "base" || name === "class" || name === "className")
        parts.push(evaluate(value, true));
      if (name === "variants" && value.type === "ObjectExpression")
        for (const group of propertyValues(value))
          if (group.type === "ObjectExpression")
            parts.push(union(propertyValues(group).map(option)));
      if (name === "compoundVariants" && value.type === "ArrayExpression")
        for (const compound of value.elements)
          parts.push(
            combine(classValuesOf(compound).map((v) => evaluate(v, true))),
          );
      if (name === "slots" && value.type === "ObjectExpression")
        slots.push(...propertyValues(value).map((v) => evaluate(v, true)));
    }
    return { parts, slots };
  };

  const variantsBuilder = (call) => {
    const isCva = call.callee.name === "cva";
    const config = isCva ? call.arguments[1] : call.arguments[0];
    const base =
      isCva && call.arguments[0] ? [evaluate(call.arguments[0], true)] : [];
    if (config?.type !== "ObjectExpression") return union(base);
    const { parts, slots } = variantsConfig(config);
    return union([combine([...base, ...parts]), ...slots]);
  };

  const call = (node) => {
    switch (builderKind(node)) {
      case "join":
        return combine(node.arguments.map((arg) => evaluate(arg, true)));
      case "variants":
        return variantsBuilder(node);
      case "variants-call":
        return combine(
          node.arguments
            .flatMap(classValuesOf)
            .map((value) => evaluate(value, true)),
        );
      case null:
      default:
        return [empty];
    }
  };

  const evaluate = (raw, compose) => {
    let node = raw;
    while (node && wrappers.has(node.type)) node = node.expression;
    switch (node?.type) {
      case "Literal":
        return typeof node.value === "string"
          ? [fromTokens(splitClassTokens(node.value), node)]
          : [empty];
      case "TemplateLiteral":
        return combine([
          [fromTokens(templateTokens(node), node)],
          ...node.expressions.map((part) => evaluate(part, true)),
        ]);
      case "ConditionalExpression":
        return union([
          evaluate(node.consequent, compose),
          evaluate(node.alternate, compose),
        ]);
      case "LogicalExpression":
        return node.operator === "&&"
          ? evaluate(node.right, compose)
          : union([
              evaluate(node.left, compose),
              evaluate(node.right, compose),
            ]);
      case "ArrayExpression": {
        const parts = node.elements.map((element) =>
          evaluate(element, compose),
        );
        return compose ? combine(parts) : union(parts);
      }
      case "ObjectExpression":
        return compose
          ? [objectKeys(node, node)]
          : union(propertyValues(node).map((value) => evaluate(value, false)));
      case "CallExpression":
        return call(node);
      case "JSXExpressionContainer":
        return evaluate(node.expression, compose);
      case "JSXAttribute":
        return evaluate(node.value, true);
      default:
        return [empty];
    }
  };

  return evaluate;
}

function templateTokens(template) {
  const last = template.quasis.length - 1;
  return template.quasis.flatMap(({ value }, index) => {
    const text = value.cooked ?? value.raw;
    const tokens = splitClassTokens(text);
    const start = index > 0 && !/^\s/.test(text) ? 1 : 0;
    const end =
      index < last && !/\s$/.test(text) ? tokens.length - 1 : tokens.length;
    return tokens.slice(start, Math.max(start, end));
  });
}

function propertyValues(object) {
  return object.properties.flatMap((property) =>
    property.type === "Property" ? [property.value] : [],
  );
}

function classValuesOf(object) {
  return object?.type === "ObjectExpression"
    ? object.properties.filter(isClassKey).map((property) => property.value)
    : [];
}
