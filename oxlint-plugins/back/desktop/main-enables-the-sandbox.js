import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
  readImportedCall,
  unwrap,
} from "./desktop-file.js";

const startingMethods = new Set(["whenReady", "requestSingleInstanceLock"]);
const securityModules = ["./security.js", "./security"];

export const mainEnablesTheSandbox = {
  id: "main-enables-the-sandbox",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require the desktop entry, `src/main/main.ts` or any file that waits for the app to be ready, to call `enableSandboxForAllRenderers()` or `app.enableSandbox()` at top level before it starts the app.",
    },
    schema: [],
    messages: {
      missing:
        "This file starts the app but never calls `enableSandboxForAllRenderers()` from `./security.js` (or `app.enableSandbox()`) at top level. Without it a window created without `sandbox: true` gets a renderer that can reach Node through its preload. Call `enableSandboxForAllRenderers();` as a top-level statement, before `app.requestSingleInstanceLock()` and `app.whenReady()`.",
      late: "`{{call}}` runs after the app has started: Electron only sandboxes every renderer when `app.enableSandbox()` is called before the app is ready. Move this call above the first `app.requestSingleInstanceLock()` or `app.whenReady()`.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || place.side !== "main") return {};
    const entry = isMainFile(place, "main.ts");
    let electron = noImports();
    let security = noImports();
    const starts = [];
    return {
      Program(program) {
        electron = collectImports(program, "electron");
        security = mergeBindings(
          securityModules.map((source) => collectImports(program, source)),
        );
      },
      CallExpression(node) {
        const call = readImportedCall(node, electron);
        if (call?.object === "app" && startingMethods.has(call.method))
          starts.push(node);
      },
      "Program:exit"(program) {
        if (!entry && starts.length === 0) return;
        const sandbox = program.body.find((statement) =>
          isSandboxCall(statement, electron, security),
        );
        if (sandbox === undefined) {
          context.report({ node: program, messageId: "missing" });
          return;
        }
        const first = Math.min(...starts.map((node) => node.range[0]));
        if (first < sandbox.range[0])
          context.report({
            node: sandbox,
            messageId: "late",
            data: { call: context.sourceCode.getText(sandbox.expression) },
          });
      },
    };
  },
};

function mergeBindings(list) {
  const locals = new Map();
  const namespaces = new Set();
  for (const bindings of list) {
    for (const [local, imported] of bindings.locals)
      locals.set(local, imported);
    for (const namespace of bindings.namespaces) namespaces.add(namespace);
  }
  return { locals, namespaces };
}

function isSandboxCall(statement, electron, security) {
  if (statement.type !== "ExpressionStatement") return false;
  const expression = unwrap(statement.expression);
  if (expression?.type !== "CallExpression") return false;
  if (
    readImported(expression.callee, security) === "enableSandboxForAllRenderers"
  )
    return true;
  const call = readImportedCall(expression, electron);
  return call?.object === "app" && call.method === "enableSandbox";
}
