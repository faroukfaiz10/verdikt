import {
  isProcessKill,
  readStaticKey,
  readStringLiteral,
} from "../../kit/ast.js";
import { locateInPackageSource } from "../../kit/paths.js";

const notOutside = /^(\.|\/|#|@repo\/|@nestjs\/)/;
const clientFile = /^[^/]+\.client$/;

function clientFolder(filename) {
  if (!filename.endsWith(".client.ts")) return null;
  const location = locateInPackageSource(filename, "packages/core");
  if (location === null) return null;
  const { folders } = location;
  return folders[0] === "modules" && folders.includes("adapters")
    ? folders.join("/")
    : null;
}

function valueSpecifiers(node) {
  if (node.importKind === "type") return [];
  return node.specifiers.filter((specifier) => specifier.importKind !== "type");
}

function isSiblingClient(source, folder) {
  const prefix = [`@repo/core/${folder}/`, "./"].find((candidate) =>
    source.startsWith(candidate),
  );
  return prefix !== undefined && clientFile.test(source.slice(prefix.length));
}

function isDeclaredInFile(identifier, sourceCode) {
  for (
    let scope = sourceCode.getScope(identifier);
    scope !== null;
    scope = scope.upper
  ) {
    const variable = scope.set.get(identifier.name);
    if (variable !== undefined && variable.defs.length > 0) return true;
  }
  return false;
}

function isGlobalFetch(callee, sourceCode) {
  if (callee.type === "Identifier")
    return callee.name === "fetch" && !isDeclaredInFile(callee, sourceCode);
  return (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "globalThis" &&
    readStaticKey(callee) === "fetch"
  );
}

function isOutsideRequire({ callee, arguments: args }) {
  if (callee.type !== "Identifier" || callee.name !== "require") return false;
  const source = readStringLiteral(args[0]);
  return source !== null && !notOutside.test(source);
}

function calledName(callee) {
  if (callee.type === "Identifier") return callee.name;
  return callee.type === "MemberExpression" &&
    callee.object.type === "Identifier"
    ? callee.object.name
    : null;
}

export const clientWrapsAnOutsideDependency = {
  id: "client-wraps-an-outside-dependency",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a `*.client.ts` under the adapters of a core module to wrap something outside: a value import of an outside package or node builtin, a call to `fetch` or `process.kill`, or a call into a sibling client.",
    },
    schema: [],
    messages: {
      wrapsNothing:
        "This file is named a client but wraps nothing outside, and `client` means a thin layer over something external. It has no value import of an outside package or node builtin, static or dynamic, no call to `fetch(...)` or `process.kill(...)`, and calls no function of a sibling `*.client.ts`; `@repo/` and `@nestjs/` imports do not count, nor does only constructing a sibling client. Rename it for what it does: application logic is a `*.service.ts`, a program entrypoint leaves `adapters/`, a class that hands out clients is not one.",
    },
  },
  create(context) {
    const folder = clientFolder(context.filename);
    if (folder === null) return {};
    const siblingClients = new Set();
    const called = new Set();
    let wrapsOutside = false;
    return {
      ImportDeclaration(node) {
        const specifiers = valueSpecifiers(node);
        if (specifiers.length === 0) return;
        const source = node.source.value;
        if (!notOutside.test(source)) wrapsOutside = true;
        else if (isSiblingClient(source, folder))
          for (const { local } of specifiers) siblingClients.add(local.name);
      },
      ImportExpression(node) {
        const source = readStringLiteral(node.source);
        if (source !== null && !notOutside.test(source)) wrapsOutside = true;
      },
      CallExpression(node) {
        const { callee } = node;
        if (
          isGlobalFetch(callee, context.sourceCode) ||
          isProcessKill(callee) ||
          isOutsideRequire(node)
        )
          wrapsOutside = true;
        const name = calledName(callee);
        if (name !== null) called.add(name);
      },
      "Program:exit"(program) {
        const delegates = [...siblingClients].some((name) => called.has(name));
        if (!wrapsOutside && !delegates)
          context.report({ node: program, messageId: "wrapsNothing" });
      },
    };
  },
};
