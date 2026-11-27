import { readStaticKey } from "../../kit/ast.js";
import {
  bridgeModule,
  collectImports,
  comesFrom,
  isStringLike,
  locateRuntimeFile,
  noImports,
  readImportedCall,
  readPropertyKey,
  unwrap,
} from "./desktop-file.js";

const channelMethods = {
  ipcMain: new Set([
    "on",
    "once",
    "off",
    "addListener",
    "prependListener",
    "prependOnceListener",
    "removeListener",
    "removeAllListeners",
    "handle",
    "handleOnce",
    "removeHandler",
  ]),
  ipcRenderer: new Set([
    "on",
    "once",
    "off",
    "addListener",
    "prependListener",
    "prependOnceListener",
    "removeListener",
    "removeAllListeners",
    "send",
    "sendSync",
    "sendToHost",
    "invoke",
    "postMessage",
  ]),
};

const contentsHolder = /contents$/i;
const contentsProperties = new Set(["webContents", "sender"]);

export const ipcChannelsComeFromTheBridge = {
  id: "ipc-channels-come-from-the-bridge",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require IPC channel names and posted message types in apps/desktop/src to be constants imported from @repo/sdk/electron-bridge, never string literals.",
    },
    schema: [],
    messages: {
      channel:
        "The channel of `{{call}}` must be a constant imported from `@repo/sdk/electron-bridge`, such as `HOST_PORT_REQUEST`: main, preload and web all read the channel names from that one module, so a typo cannot open a channel nobody guards and a rename reaches every side. Add the name to `electron-bridge.ts` and import it.",
      literal:
        "`{{call}}` sends a string literal as its channel or message type. Main, preload and web read these names from `@repo/sdk/electron-bridge` (and the host's from `@repo/host/host-protocol`), so a typo cannot drift between sides. Add the name there and import the constant.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null) return {};
    let electron = noImports();
    let bridge = noImports();
    const text = (node) => context.sourceCode.getText(node.callee);
    return {
      Program(program) {
        electron = collectImports(program, "electron");
        bridge = collectImports(program, bridgeModule);
      },
      CallExpression(node) {
        const [first] = node.arguments;
        if (first === undefined) return;
        const call = readImportedCall(node, electron);
        if (call !== null && channelMethods[call.object]?.has(call.method)) {
          if (!comesFrom(first, bridge))
            context.report({
              node: first,
              messageId: "channel",
              data: { call: text(node) },
            });
          return;
        }
        const { callee } = node;
        if (callee.type !== "MemberExpression") return;
        const method = readStaticKey(callee);
        if (method === "send" && isContents(callee.object)) {
          if (!comesFrom(first, bridge))
            context.report({
              node: first,
              messageId: "channel",
              data: { call: text(node) },
            });
          return;
        }
        if (method !== "postMessage") return;
        const sent = unwrap(first);
        const posted = sent?.type === "ObjectExpression";
        const type = posted ? readTypeProperty(sent) : sent;
        if (type === null) return;
        if (isStringLike(type))
          context.report({
            node: type,
            messageId: "literal",
            data: { call: text(node) },
          });
        else if (
          !posted &&
          isContents(callee.object) &&
          !comesFrom(type, bridge)
        )
          context.report({
            node: type,
            messageId: "channel",
            data: { call: text(node) },
          });
      },
    };
  },
};

function readTypeProperty(object) {
  for (const property of object.properties)
    if (property.type === "Property" && readPropertyKey(property) === "type")
      return unwrap(property.value);
  return null;
}

function isContents(node) {
  const target = unwrap(node);
  if (target?.type === "Identifier") return contentsHolder.test(target.name);
  return (
    target?.type === "MemberExpression" &&
    contentsProperties.has(readStaticKey(target))
  );
}
