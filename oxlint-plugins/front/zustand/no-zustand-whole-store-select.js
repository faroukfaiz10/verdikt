export const noZustandWholeStoreSelect = {
  id: "no-zustand-whole-store-select",
  meta: {
    type: "problem",
    docs: {
      description:
        "Flag store hook calls that subscribe to the entire zustand state instead of one slice.",
    },
    schema: [],
    messages: {
      noSelector:
        "`{{hook}}()` is called without a selector, which makes this component re-render after any change anywhere in the store. Read only the slice it uses, such as `{{hook}}((s) => s.field)`.",
      identity:
        "`(s) => s` is an identity selector: it subscribes `{{hook}}` to the whole store, which is no better than calling it bare. Read only the slice the component uses, such as `{{hook}}((s) => s.field)`.",
    },
  },
  create(context) {
    return {
      CallExpression(call) {
        const messageId = spotWholeStoreRead(call);
        if (messageId !== null) {
          context.report({
            node: call,
            messageId,
            data: { hook: call.callee.name },
          });
        }
      },
    };
  },
};

const wordCharacters = new Set(
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_",
);

function spotWholeStoreRead(call) {
  if (call.callee.type !== "Identifier" || !isStoreHookName(call.callee.name)) {
    return null;
  }
  if (call.arguments.length === 0) return "noSelector";
  return echoesItsArgument(call.arguments[0]) ? "identity" : null;
}

function isStoreHookName(name) {
  if (
    name.length < "useXStore".length ||
    !name.startsWith("use") ||
    !name.endsWith("Store")
  ) {
    return false;
  }
  const [initial, ...middle] = name.slice(3, -"Store".length);
  return (
    initial >= "A" &&
    initial <= "Z" &&
    middle.every((char) => wordCharacters.has(char))
  );
}

function echoesItsArgument(selector) {
  if (selector?.type !== "ArrowFunctionExpression") return false;
  const [state] = selector.params;
  return (
    state?.type === "Identifier" &&
    selector.body.type === "Identifier" &&
    selector.body.name === state.name
  );
}
