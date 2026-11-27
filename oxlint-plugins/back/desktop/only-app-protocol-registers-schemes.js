import { readStaticKey } from "../../kit/ast.js";
import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
} from "./desktop-file.js";

const registering =
  /^(handle|unhandle|registerSchemesAsPrivileged|(register|unregister|intercept|unintercept)[A-Za-z]*Protocol)$/;

export const onlyAppProtocolRegistersSchemes = {
  id: "only-app-protocol-registers-schemes",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow scheme registration and protocol handlers only in apps/desktop/src/main/app-protocol.ts.",
    },
    schema: [],
    messages: {
      protocol:
        "Only `src/main/app-protocol.ts` calls `protocol.{{method}}`, because a protocol handler serves files to the page and its privileges decide what the page may do: two places doing it means two path checks and two content security policies to keep in step. Add the scheme or handler to `app-protocol.ts`.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || isMainFile(place, "app-protocol.ts")) return {};
    let electron = noImports();
    return {
      Program(program) {
        electron = collectImports(program, "electron");
      },
      MemberExpression(node) {
        const method = readStaticKey(node);
        if (method === null || !registering.test(method)) return;
        const { object } = node;
        const onProtocol =
          readImported(object, electron) === "protocol" ||
          (object.type === "MemberExpression" &&
            readStaticKey(object) === "protocol");
        if (onProtocol)
          context.report({ node, messageId: "protocol", data: { method } });
      },
    };
  },
};
