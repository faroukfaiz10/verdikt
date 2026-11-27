import { readName, readStringLiteral } from "../../kit/ast.js";
import { toPosix } from "../../kit/paths.js";

const tsdownConfig = /(^|\/)tsdown\.config\.[cm]?[jt]s$/;

function resolvesSourceAlone(value) {
  return (
    value.type === "ArrayExpression" &&
    value.elements.length === 1 &&
    readStringLiteral(value.elements[0]) === "source"
  );
}

export const tsdownResolvesSourceAlone = {
  id: "tsdown-resolves-source-alone",
  meta: {
    type: "problem",
    docs: {
      description:
        'Require a tsdown config that sets `conditionNames` to list `["source"]` alone, so that rolldown adds the conditions of each import kind and a `require()` of a dual package gets its CommonJS build.',
    },
    schema: [],
    messages: {
      extra:
        '`conditionNames` lists more than `"source"`, or computes its list: rolldown then stops adding the conditions of each import kind, and a `require()` of a dual package gets its ES build, which breaks once bundled (`crc32.unsigned is not a function`). Write `conditionNames: ["source"]`: rolldown adds `import` or `require`, then `node` and `default`, itself.',
    },
  },
  create(context) {
    if (!tsdownConfig.test(toPosix(context.filename))) return {};
    return {
      Property(node) {
        if (node.computed || readName(node.key) !== "conditionNames") return;
        if (!resolvesSourceAlone(node.value))
          context.report({ node: node.value, messageId: "extra" });
      },
    };
  },
};
