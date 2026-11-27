import { readStaticKey } from "../../kit/ast.js";
import { locateInHostSource } from "./host-file.js";

export const applicationContextNeverAborts = {
  id: "application-context-never-aborts",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require NestFactory.createApplicationContext() in packages/host to pass an options object with abortOnError: false.",
    },
    schema: [],
    messages: {
      abortsOnError:
        "Pass `{ abortOnError: false }` to `NestFactory.createApplicationContext()`, because Nest otherwise calls `process.abort()` on a boot error and the parent never receives the fatal message `main.ts` sends.",
    },
  },
  create(context) {
    if (locateInHostSource(context.filename) === null) return {};
    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== "MemberExpression" ||
          callee.object.type !== "Identifier" ||
          callee.object.name !== "NestFactory" ||
          readStaticKey(callee) !== "createApplicationContext"
        )
          return;
        if (disablesAbort(node.arguments[1])) return;
        context.report({
          node: node.arguments[1] ?? node,
          messageId: "abortsOnError",
        });
      },
    };
  },
};

function disablesAbort(options) {
  if (options?.type !== "ObjectExpression") return false;
  return options.properties.some(
    (property) =>
      property.type === "Property" &&
      !property.computed &&
      property.key.type === "Identifier" &&
      property.key.name === "abortOnError" &&
      property.value.type === "Literal" &&
      property.value.value === false,
  );
}
