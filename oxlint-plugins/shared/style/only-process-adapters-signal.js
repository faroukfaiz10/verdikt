import {
  isProcess,
  isProcessKill,
  readStringLiteral,
  readName,
} from "../../kit/ast.js";
import { hasFolder, toPosix } from "../../kit/paths.js";

const signalHelper = "packages/core/src/libs/process/process-signal.ts";
const helperSource = "@repo/core/libs/process/process-signal";
const helperUsers = [
  "packages/core/src/modules/process",
  "packages/core/src/modules/shell-environment/adapters/shell-environment",
];
const supervisor = "apps/desktop/src/main/utility-child-supervisor.ts";
const processModule = /^(node:)?process$/;

function isSignalZeroProbe(member) {
  const call = member.parent;
  if (call?.type !== "CallExpression" || call.callee !== member) return false;
  const signal = call.arguments[1];
  return signal?.type === "Literal" && signal.value === 0;
}

function bindsKill(pattern) {
  return (
    pattern.type === "ObjectPattern" &&
    pattern.properties.some(
      (property) =>
        property.type === "Property" &&
        !property.computed &&
        readName(property.key) === "kill",
    )
  );
}

function isReflectGetKill({ callee, arguments: args }) {
  return (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "Reflect" &&
    callee.property.name === "get" &&
    isProcess(args[0]) &&
    readStringLiteral(args[1]) === "kill"
  );
}

export const onlyProcessAdaptersSignal = {
  id: "only-process-adapters-signal",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `process.kill` only in `sendSignal` of `packages/core/src/libs/process/process-signal.ts`, the one place that decides which pids a signal may reach, and let only the process module and the login shell read call it, because every signal goes through the owner that verified the process's identity.",
    },
    schema: [],
    messages: {
      signalling:
        "`{{what}}` signals a pid nobody checked, and a recycled pid is a stranger's process. Every signal goes through the owner that verified the identity: use `ProcessService` of `packages/core/src/modules/process`. Only the literal probe `process.kill(pid, 0)` stays allowed everywhere, since it sends nothing. Specs may signal freely, and the desktop supervisor signals the child it holds.",
      helperImport:
        "`sendSignal` is for the owners of a process only: the process module, which verified the identity of what it signals, and the login shell read, which signals the shell it started itself. Anywhere else, reap through `ProcessService` of `packages/core/src/modules/process`.",
    },
  },
  create(context) {
    const { filename } = context;
    if (
      filename.endsWith(".spec.ts") ||
      filename.endsWith(supervisor) ||
      toPosix(filename).endsWith(signalHelper)
    )
      return {};
    const report = (node, what) =>
      context.report({ node, messageId: "signalling", data: { what } });
    return {
      MemberExpression(node) {
        if (isProcessKill(node) && !isSignalZeroProbe(node))
          report(node, "process.kill");
      },
      VariableDeclarator(node) {
        if (isProcess(node.init) && bindsKill(node.id))
          report(node, "const { kill } = process");
      },
      ImportDeclaration(node) {
        if (
          node.source.value === helperSource &&
          !helperUsers.some((folder) => hasFolder(filename, folder))
        ) {
          context.report({ node, messageId: "helperImport" });
          return;
        }
        if (!processModule.test(node.source.value)) return;
        for (const specifier of node.specifiers)
          if (
            specifier.type === "ImportSpecifier" &&
            readName(specifier.imported) === "kill"
          )
            report(specifier, `import { kill } from "${node.source.value}"`);
      },
      CallExpression(node) {
        if (isReflectGetKill(node))
          report(node, 'Reflect.get(process, "kill")');
      },
    };
  },
};
