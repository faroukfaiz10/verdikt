import { hasFolder, segments } from "../../kit/paths.js";

const JSON_METHODS = new Set(["stringify", "parse"]);
const MESSAGE =
  "A JSON column can change shape, and a value already written on a user's machine cannot be corrected, so the code must know which shape it reads. Read and write it through `versionedJson(schema)` from `@repo/core/libs/json/versioned-json`, which stores a version and validates on read, instead of";

export const noRawJsonInPersistence = {
  id: "no-raw-json-in-persistence",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid JSON.stringify and JSON.parse in repositories and mappers, which go through versionedJson.",
    },
    schema: [],
  },
  create(context) {
    if (!isPersistenceFile(context.filename)) return {};
    return {
      MemberExpression(node) {
        if (node.object.type !== "Identifier" || node.object.name !== "JSON") {
          return;
        }
        const method = readMemberName(node);
        if (!JSON_METHODS.has(method)) return;
        context.report({ node, message: `${MESSAGE} \`JSON.${method}\`.` });
      },
      VariableDeclarator(node) {
        if (node.init?.type !== "Identifier" || node.init.name !== "JSON") {
          return;
        }
        context.report({
          node,
          message: `${MESSAGE} taking methods off \`JSON\`.`,
        });
      },
    };
  },
};

function isPersistenceFile(filename) {
  const fileName = segments(filename).at(-1) ?? "";
  if (fileName.endsWith(".repository.ts")) return true;
  return fileName.endsWith(".mapper.ts") && !hasFolder(filename, "adapters");
}

function readMemberName(node) {
  if (!node.computed) return node.property.name;
  return node.property.type === "Literal" ? node.property.value : null;
}
