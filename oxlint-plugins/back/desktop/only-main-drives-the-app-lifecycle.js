import { readStaticKey } from "../../kit/ast.js";
import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
} from "./desktop-file.js";

const lifecycleMethods = new Set([
  "on",
  "once",
  "addListener",
  "prependListener",
  "prependOnceListener",
  "whenReady",
  "requestSingleInstanceLock",
]);

export const onlyMainDrivesTheAppLifecycle = {
  id: "only-main-drives-the-app-lifecycle",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `app.on`, `app.once`, `app.whenReady` and `app.requestSingleInstanceLock` only in apps/desktop/src/main/main.ts.",
    },
    schema: [],
    messages: {
      lifecycle:
        "Only `src/main/main.ts` calls `app.{{method}}`, so the order in which the app locks its single instance, waits for ready, opens its window and stops the host before quitting reads top to bottom in one file. Export a function from this module and call it from `main.ts` at the right step.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || isMainFile(place, "main.ts")) return {};
    let electron = noImports();
    return {
      Program(program) {
        electron = collectImports(program, "electron");
      },
      MemberExpression(node) {
        const method = readStaticKey(node);
        if (
          method !== null &&
          lifecycleMethods.has(method) &&
          readImported(node.object, electron) === "app"
        )
          context.report({ node, messageId: "lifecycle", data: { method } });
      },
    };
  },
};
