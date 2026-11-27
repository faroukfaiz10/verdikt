export const noConditionalVariant = {
  id: "no-conditional-variant",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "The variant and size of a design-system component are never picked inline with a ternary, && or ||.",
    },
    schema: [],
    messages: {
      inline:
        "`{{prop}}` of <{{component}}> is picked inline with {{operator}}. A look chosen inside the markup hides which ones this screen can show and lets the branches drift apart. Compute it once in a named variable or prop (`const {{prop}} = ...;` then `{{prop}}={{{prop}}}`), or render one <{{component}}> per branch.",
    },
  },
  create(context) {
    const designSystemNames = new Set();
    return {
      Program(program) {
        for (const statement of program.body) {
          if (
            statement.type !== "ImportDeclaration" ||
            !designSystemSource.test(statement.source.value)
          )
            continue;
          for (const specifier of statement.specifiers)
            designSystemNames.add(specifier.local.name);
        }
      },
      JSXAttribute(attribute) {
        if (
          attribute.name.type !== "JSXIdentifier" ||
          !lookProps.has(attribute.name.name) ||
          attribute.value?.type !== "JSXExpressionContainer"
        )
          return;
        const operator = describeOperator(
          peelWrappers(attribute.value.expression),
        );
        if (operator === null) return;
        const element = attribute.parent;
        const root = rootName(element.name);
        if (root === null || !designSystemNames.has(root)) return;
        context.report({
          node: attribute,
          messageId: "inline",
          data: {
            prop: attribute.name.name,
            component: context.sourceCode.getText(element.name),
            operator,
          },
        });
      },
    };
  },
};

const designSystemSource = /^~\/components\/ui\//;

const lookProps = new Set(["variant", "size"]);

const wrappers = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
]);

function peelWrappers(node) {
  let inner = node;
  while (wrappers.has(inner.type)) inner = inner.expression;
  return inner;
}

function describeOperator(expression) {
  if (expression.type === "ConditionalExpression") return "a ternary";
  if (expression.type !== "LogicalExpression") return null;
  if (expression.operator !== "??") return `\`${expression.operator}\``;
  const hidden = describeHiddenOperator(expression);
  return hidden === null ? null : `${hidden} inside \`??\``;
}

function describeHiddenOperator(expression) {
  for (const side of [expression.left, expression.right]) {
    const inner = peelWrappers(side);
    const operator =
      inner.type === "LogicalExpression" && inner.operator === "??"
        ? describeHiddenOperator(inner)
        : describeOperator(inner);
    if (operator !== null) return operator;
  }
  return null;
}

function rootName(name) {
  if (name.type === "JSXIdentifier") return name.name;
  if (name.type === "JSXMemberExpression") return rootName(name.object);
  return null;
}
