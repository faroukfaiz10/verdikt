import { nameReactCall } from "./react-call.js";

export const noManualMemoization = {
  id: "no-manual-memoization",
  meta: {
    type: "problem",
    docs: {
      description:
        "Leave memoization to the React Compiler instead of useMemo, useCallback or memo.",
    },
    schema: [],
    messages: {
      byHand:
        "`{{hook}}` memoizes by hand work the compiler already caches, and its dependency array ends up out of step with the code it wraps. Inline the computation or the function. If the compiler skips this code because of a library it flags as `incompatible-library`, switch this rule off for that single line and leave a comment giving the reason.",
    },
  },
  create(context) {
    return {
      CallExpression(call) {
        const hook = nameReactCall(context, call.callee, reactMemoizers);
        if (hook !== null) {
          context.report({ node: call, messageId: "byHand", data: { hook } });
        }
      },
    };
  },
};

const reactMemoizers = new Set(["useMemo", "useCallback", "memo"]);
