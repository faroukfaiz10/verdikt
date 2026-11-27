import { moduleSourceVisitors } from "../../kit/module-sources.js";
import { isCoreMessage, isCoreMessageInSlot } from "../core/core-surface.js";
import { locateInServerSource } from "./server-file.js";

const desktopOnly =
  /^(electron|better-sqlite3|@repo\/host|@repo\/sdk|@repo\/db\/sqlite[^/]*)(\/|$)/;
export const importsStayInBounds = {
  id: "imports-stay-in-bounds",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep apps/server/src inside the server's boundaries: nothing of the desktop, no SQLite variant of the core database, and core messages only from their slot. Which files of a core module the server may import is verdikt-core/imports-only-public-api's job.",
    },
    schema: [],
    messages: {
      desktopOnly:
        "The server never imports `{{source}}`: it belongs to the desktop side (Electron, the host, the oRPC contract, SQLite), and the server runs alone on Postgres. Use the Postgres or platform-neutral counterpart instead.",
      sqliteVariant:
        "The server runs on Postgres, so it never opens the host's SQLite database: use `CoreDatabaseModule.forPostgres()`.",
      messageOutOfSlot:
        "`{{source}}` is not in its slot: the server imports a message from `<module>/commands/<name>/<name>.command`, `<module>/queries/<name>/<name>.query` or the `<name>.response.dto` beside it, where its handler is mounted.",
    },
  },
  create(context) {
    if (locateInServerSource(context.filename) === null) return {};

    const check = (node, source) => {
      if (desktopOnly.test(source)) {
        context.report({ node, messageId: "desktopOnly", data: { source } });
        return;
      }
      if (isCoreMessage(source) && !isCoreMessageInSlot(source))
        context.report({
          node,
          messageId: "messageOutOfSlot",
          data: { source },
        });
    };

    return {
      ...moduleSourceVisitors(check),
      MemberExpression(node) {
        if (
          node.object.type === "Identifier" &&
          node.object.name === "CoreDatabaseModule" &&
          !node.computed &&
          node.property.type === "Identifier" &&
          node.property.name === "forSqlite"
        )
          context.report({ node, messageId: "sqliteVariant" });
      },
    };
  },
};
