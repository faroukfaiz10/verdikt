import { readStaticKey } from "../../kit/ast.js";
import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
} from "./desktop-file.js";

export const onlySecurityOpensExternalUrls = {
  id: "only-security-opens-external-urls",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `shell.openExternal` only in apps/desktop/src/main/security.ts, which checks the URL's protocol first.",
    },
    schema: [],
    messages: {
      openExternal:
        "`shell.openExternal` hands a URL to the operating system, which runs whatever handler its protocol names (`file:`, `smb:`, a custom app scheme), so only `src/main/security.ts` calls it, after checking the protocol is `http:`, `https:` or `mailto:`. Call `openExternally()` from `./security.js` instead.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || isMainFile(place, "security.ts")) return {};
    let electron = noImports();
    return {
      Program(program) {
        electron = collectImports(program, "electron");
      },
      MemberExpression(node) {
        if (
          readStaticKey(node) === "openExternal" &&
          readImported(node.object, electron) === "shell"
        )
          context.report({ node, messageId: "openExternal" });
      },
    };
  },
};
