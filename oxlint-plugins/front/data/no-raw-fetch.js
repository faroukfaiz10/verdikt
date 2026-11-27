import { hasFolder, toPosix } from "../../kit/paths.js";

const globalReceivers = new Set(["window", "globalThis", "self"]);

export const noRawFetch = {
  id: "no-raw-fetch",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep raw fetch() calls inside api/, lib/ and mutations files.",
    },
    schema: [],
  },
  create(context) {
    if (isFetchAllowedIn(toPosix(context.filename ?? ""))) return {};
    return {
      CallExpression(call) {
        if (callsGlobalFetch(call.callee)) reportRawFetch(context, call);
      },
    };
  },
};

function isFetchAllowedIn(path) {
  return (
    hasFolder(path, "api") ||
    hasFolder(path, "lib") ||
    path.endsWith(".mutations.ts")
  );
}

function callsGlobalFetch(callee) {
  if (callee.type === "Identifier") return callee.name === "fetch";
  if (callee.type !== "MemberExpression" || callee.computed) return false;
  return (
    callee.object.type === "Identifier" &&
    globalReceivers.has(callee.object.name) &&
    callee.property.type === "Identifier" &&
    callee.property.name === "fetch"
  );
}

function reportRawFetch(context, call) {
  context.report({
    node: call,
    message:
      "A raw fetch() call sits in this file, away from api/, lib/ and mutations files, so the request skips the SDK client, TanStack Query's cache and the common error handling. Put the request in `lib/`, a queries file under `api/` or a `*.mutations.ts` file, then use the hook built there.",
  });
}
