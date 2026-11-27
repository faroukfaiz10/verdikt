import { readStaticKey, readStringLiteral } from "../../kit/ast.js";
import { isMainFile, locateRuntimeFile, unwrap } from "./desktop-file.js";

const fileUrl = /^\s*file:/i;

export const onlyMainWindowLoadsTheApp = {
  id: "only-main-window-loads-the-app",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `loadFile` and `file:` URLs in apps/desktop/src, and allow `loadURL` only in src/main/main-window.ts.",
    },
    schema: [],
    messages: {
      loadFile:
        "The window never loads a file from disk: a `file:` page can read any other local file and gets no content security policy. Load the app from `verdikt-app://app/` (`resolveRendererSource()` in `./renderer-source.js`), which `app-protocol.ts` serves from the bundle with a strict policy.",
      fileUrl:
        "`loadURL` receives a `file:` URL: a `file:` page can read any other local file and gets no content security policy. Load the app from `verdikt-app://app/` (`resolveRendererSource()` in `./renderer-source.js`), which `app-protocol.ts` serves from the bundle with a strict policy.",
      misplaced:
        "Only `src/main/main-window.ts` calls `loadURL`, so the one URL a window loads is chosen next to the window's security settings. Pass the URL to `createMainWindow()` instead.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null) return {};
    const allowedHere = isMainFile(place, "main-window.ts");
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== "MemberExpression") return;
        const method = readStaticKey(callee);
        if (method === "loadFile") {
          context.report({ node, messageId: "loadFile" });
          return;
        }
        if (method !== "loadURL") return;
        if (!allowedHere) context.report({ node, messageId: "misplaced" });
        if (isFileUrl(node.arguments[0]))
          context.report({ node: node.arguments[0], messageId: "fileUrl" });
      },
    };
  },
};

function isFileUrl(node) {
  const value = unwrap(node);
  if (value === undefined || value === null) return false;
  const literal = readStringLiteral(value);
  if (literal !== null) return fileUrl.test(literal);
  if (value.type === "TemplateLiteral")
    return fileUrl.test(value.quasis[0].value.cooked ?? "");
  if (value.type === "BinaryExpression" && value.operator === "+")
    return isFileUrl(value.left);
  if (value.type === "MemberExpression") return isFileUrl(value.object);
  if (value.type === "CallExpression") {
    const { callee } = value;
    const name =
      callee.type === "Identifier"
        ? callee.name
        : callee.type === "MemberExpression"
          ? readStaticKey(callee)
          : null;
    if (name === "pathToFileURL") return true;
    if (callee.type === "MemberExpression") return isFileUrl(callee.object);
  }
  if (
    value.type === "NewExpression" &&
    value.callee.type === "Identifier" &&
    value.callee.name === "URL"
  )
    return isFileUrl(value.arguments[0]);
  return false;
}
