export const noFormWatch = {
  id: "no-form-watch",
  meta: {
    type: "problem",
    docs: {
      description:
        "Read react-hook-form values through useWatch, never through watch.",
    },
    schema: [],
    messages: {
      staleRead:
        "`watch` reads this form field outside the render cycle, and the React Compiler memoises that call against a form instance whose identity never changes, so the component keeps showing what the field held when it first rendered. Subscribe to the field through react-hook-form's `useWatch({ control, name })` instead.",
    },
  },
  create(context) {
    const flagStaleRead = (node) =>
      context.report({ node, messageId: "staleRead" });
    return {
      CallExpression(call) {
        if (isWatchMethodCall(call)) flagStaleRead(call);
      },
      VariableDeclarator(declarator) {
        listWatchKeysPulledOut(declarator).forEach(flagStaleRead);
      },
    };
  },
};

function isWatchMethodCall(call) {
  const target = call.callee;
  return (
    target.type === "MemberExpression" &&
    !target.computed &&
    target.property.type === "Identifier" &&
    target.property.name === "watch"
  );
}

function listWatchKeysPulledOut(declarator) {
  if (declarator.id.type !== "ObjectPattern") return [];
  return declarator.id.properties.filter(
    (entry) => entry.type === "Property" && keySpellsWatch(entry.key),
  );
}

function keySpellsWatch(key) {
  if (key.type === "Identifier") return key.name === "watch";
  return key.type === "Literal" && key.value === "watch";
}
