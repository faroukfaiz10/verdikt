import { readName, readStaticKey } from "../../kit/ast.js";
import { locateRuntimeFile } from "./desktop-file.js";

const brokerEnding = "-broker.ts";

export const onlyBrokerUsesIpcMain = {
  id: "only-broker-uses-ipc-main",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `ipcMain` only in apps/desktop/src/main/*-broker.ts files.",
    },
    schema: [],
    messages: {
      ipcMain:
        "Only a `src/main/*-broker.ts` file uses `ipcMain`, because every message a page sends to the main process is a door into it, and each door must check the sender's frame and origin, as `host-port-broker.ts` does. Add the channel to a broker, or write a new `*-broker.ts` that checks its sender.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null) return {};
    if (place.side === "main" && place.fileName.endsWith(brokerEnding))
      return {};
    const namespaces = new Set();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "electron" || node.importKind === "type")
          return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier")
            namespaces.add(specifier.local.name);
          else if (
            specifier.importKind !== "type" &&
            readName(specifier.imported) === "ipcMain"
          )
            context.report({ node: specifier, messageId: "ipcMain" });
        }
      },
      ExportNamedDeclaration(node) {
        if (node.source?.value !== "electron") return;
        for (const specifier of node.specifiers)
          if (readName(specifier.local) === "ipcMain")
            context.report({ node: specifier, messageId: "ipcMain" });
      },
      MemberExpression(node) {
        if (
          node.object.type === "Identifier" &&
          namespaces.has(node.object.name) &&
          readStaticKey(node) === "ipcMain"
        )
          context.report({ node, messageId: "ipcMain" });
      },
    };
  },
};
