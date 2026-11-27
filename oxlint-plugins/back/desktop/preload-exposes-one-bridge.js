import { readStaticKey } from "../../kit/ast.js";
import {
  collectImports,
  locateRuntimeFile,
  noImports,
  readImported,
  readImportedCall,
  unwrap,
} from "./desktop-file.js";

const exposingMethods = new Map([
  ["exposeInMainWorld", 1],
  ["exposeInIsolatedWorld", 2],
]);

export const preloadExposesOneBridge = {
  id: "preload-exposes-one-bridge",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow the preload of apps/desktop to call contextBridge.exposeInMainWorld at most once and never to expose ipcRenderer or its methods.",
    },
    schema: [],
    messages: {
      twice:
        "The preload already exposes a global through `contextBridge`. It exposes one object, `DESKTOP_GLOBAL` typed `DesktopBridge` from `@repo/sdk/electron-bridge`, so everything the page can reach is listed in one type. Add the field to `DesktopBridge` and to that object instead.",
      ipcRenderer:
        "This hands `ipcRenderer`{{what}} to the page: any script running in it, an injected one included, could then send on every channel the main process listens to. Expose a function that sends one fixed channel from `@repo/sdk/electron-bridge`, or post a message the preload relays.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || place.side !== "preload") return {};
    let electron = noImports();
    const declared = new Map();
    let exposed = 0;
    return {
      Program(program) {
        electron = collectImports(program, "electron");
        for (const statement of program.body) {
          const declaration =
            statement.type === "ExportNamedDeclaration"
              ? statement.declaration
              : statement;
          if (declaration?.type !== "VariableDeclaration") continue;
          for (const declarator of declaration.declarations)
            if (declarator.id.type === "Identifier" && declarator.init !== null)
              declared.set(declarator.id.name, declarator.init);
        }
      },
      CallExpression(node) {
        const call = readImportedCall(node, electron);
        if (call?.object !== "contextBridge") return;
        const apiIndex = exposingMethods.get(call.method);
        if (apiIndex === undefined) return;
        exposed += 1;
        if (exposed > 1) context.report({ node, messageId: "twice" });
        const leak = findLeak(node.arguments[apiIndex], {
          electron,
          declared,
          seen: new Set(),
        });
        if (leak !== null)
          context.report({
            node: within(leak.node, node)
              ? leak.node
              : node.arguments[apiIndex],
            messageId: "ipcRenderer",
            data: { what: leak.what },
          });
      },
    };
  },
};

function within(inner, outer) {
  return inner.range[0] >= outer.range[0] && inner.range[1] <= outer.range[1];
}

function findLeak(node, scope) {
  const value = unwrap(node);
  if (value === undefined || value === null) return null;
  if (readImported(value, scope.electron) === "ipcRenderer")
    return { node: value, what: "" };
  if (value.type === "Identifier") {
    const init = scope.declared.get(value.name);
    if (init === undefined || scope.seen.has(value.name)) return null;
    scope.seen.add(value.name);
    return findLeak(init, scope);
  }
  if (value.type === "MemberExpression") {
    if (readImported(value.object, scope.electron) === "ipcRenderer")
      return { node: value, what: " or one of its methods" };
    return null;
  }
  if (
    value.type === "CallExpression" &&
    value.callee.type === "MemberExpression" &&
    readStaticKey(value.callee) === "bind"
  ) {
    const inner = findLeak(value.callee.object, scope);
    return inner === null
      ? null
      : { node: value, what: " or one of its methods" };
  }
  if (value.type === "ArrowFunctionExpression" && value.expression)
    return findLeak(value.body, scope);
  if (value.type === "ObjectExpression")
    return findFirstLeak(
      value.properties.map((property) =>
        property.type === "SpreadElement" ? property.argument : property.value,
      ),
      scope,
    );
  if (value.type === "ArrayExpression")
    return findFirstLeak(value.elements, scope);
  return null;
}

function findFirstLeak(nodes, scope) {
  for (const node of nodes) {
    const leak = findLeak(node, scope);
    if (leak !== null) return leak;
  }
  return null;
}
