import { nameReactCall } from "./react-call.js";

const lazyNames = new Set(["lazy"]);

export const noReactLazy = {
  id: "no-react-lazy",
  meta: {
    type: "problem",
    docs: {
      description:
        "Load code split out of the first bundle into a store of lib/loaded-code instead of React.lazy.",
    },
    schema: [],
    messages: {
      lazy: "React holds back what a Suspense boundary reveals for 300 ms after its last fallback, so a part loaded through `lazy` shows up to 300 ms after its code is in, and act() hides that wait from the specs (ADR-0127). Load it with `loadedCode` and show it with `loadedComponent` or `useLoadedCode` from `~/lib/loaded-code`.",
    },
  },
  create(context) {
    return {
      CallExpression(call) {
        if (nameReactCall(context, call.callee, lazyNames) !== null) {
          context.report({ node: call, messageId: "lazy" });
        }
      },
    };
  },
};
