const DEFAULT_MAX = 2;

const FUNCTION_TYPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);

export const maxParamsOutsideCallbacks = {
  id: "max-params-outside-callbacks",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Cap the parameters of the functions the code declares, and leave alone the callbacks a library calls with a signature of its own.",
    },
    schema: [
      {
        type: "object",
        properties: { max: { type: "integer", minimum: 0 } },
        additionalProperties: false,
      },
    ],
    messages: {
      tooMany:
        "{{name}} takes {{count}} parameters, over the {{max}} allowed: past that, a call no longer says which argument is which. Take one object and destructure it, as in `({ task, author }: CommentInput)`. A callback handed to a library, inline in its call or in the options object of that call, keeps the signature the library gives it.",
    },
  },
  create(context) {
    const max = context.options[0]?.max ?? DEFAULT_MAX;
    const check = (node) => {
      if (node.params.length <= max || isLibraryCallback(node)) return;
      context.report({
        node,
        messageId: "tooMany",
        data: {
          name: describe(node),
          count: String(node.params.length),
          max: String(max),
        },
      });
    };
    return Object.fromEntries([...FUNCTION_TYPES].map((type) => [type, check]));
  },
};

function isLibraryCallback(node) {
  let child = node;
  let parent = node.parent;
  if (parent?.type === "MethodDefinition") return false;
  while (parent?.type === "Property" && parent.value === child) {
    const literal = parent.parent;
    if (literal?.type !== "ObjectExpression") return false;
    child = literal;
    parent = literal.parent;
  }
  return (
    (parent?.type === "CallExpression" || parent?.type === "NewExpression") &&
    parent.arguments.includes(child)
  );
}

function describe(node) {
  if (node.id?.name) return `\`${node.id.name}\``;
  const parent = node.parent;
  if (parent?.type === "VariableDeclarator" && parent.id.type === "Identifier")
    return `\`${parent.id.name}\``;
  if (
    (parent?.type === "Property" || parent?.type === "MethodDefinition") &&
    parent.key.type === "Identifier"
  )
    return `\`${parent.key.name}\``;
  return "This function";
}
