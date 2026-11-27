import { readStaticKey, readStringLiteral } from "../../kit/ast.js";
import { toPosix } from "../../kit/paths.js";

const FACTORY = "/features/terminal/lib/xterm-factory.ts";
const ESCAPE_HATCH_OPTIONS = new Set([
  "windowOptions",
  "ignoreBracketedPasteMode",
]);
const OSC_HANDLER = "registerOscHandler";

export const xtermEscapeHatchesStayInTheFactory = {
  id: "xterm-escape-hatches-stay-in-the-factory",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep registerOscHandler, windowOptions and ignoreBracketedPasteMode inside features/terminal/lib/xterm-factory.ts.",
    },
    schema: [],
  },
  create(context) {
    if (toPosix(context.filename ?? "").endsWith(FACTORY)) return {};
    return {
      MemberExpression(member) {
        if (readStaticKey(member) === OSC_HANDLER)
          report(context, member, OSC_HANDLER);
      },
      CallExpression(call) {
        if (
          call.callee.type === "Identifier" &&
          call.callee.name === OSC_HANDLER
        )
          report(context, call, OSC_HANDLER);
      },
      Property(node) {
        const key = readPropertyKey(node);
        if (node.parent?.type === "ObjectPattern") {
          if (key === OSC_HANDLER) report(context, node, key);
          return;
        }
        if (ESCAPE_HATCH_OPTIONS.has(key)) report(context, node, key);
      },
      AssignmentExpression(node) {
        if (node.left.type !== "MemberExpression") return;
        const key = readStaticKey(node.left);
        if (ESCAPE_HATCH_OPTIONS.has(key)) report(context, node, key);
      },
    };
  },
};

function readPropertyKey(node) {
  if (!node.computed && node.key.type === "Identifier") return node.key.name;
  return readStringLiteral(node.key);
}

function report(context, node, name) {
  context.report({
    node,
    message: `\`${name}\` lets what a program prints reach the clipboard, the window or the shell behind the user, so it stays in features/terminal/lib/xterm-factory.ts, where every xterm option and OSC handler is set and tested against hostile output. Add the option or the handler to createXterm there, or pass a callback to it.`,
  });
}
