import { readStaticKey } from "../../kit/ast.js";
import {
  acknowledgementHint,
  hasReason,
  kyselyBindings,
  locateMigration,
  noAcknowledgement,
  readAcknowledgement,
  reportStaleReason,
} from "./db-file.js";

const rawExports = new Set(["sql", "CompiledQuery"]);

export const rawSqlIsAcknowledged = {
  id: "raw-sql-is-acknowledged",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `acknowledged.rawSql` in a migration that writes SQL by hand through kysely's sql template, its helpers or CompiledQuery.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename) === null) return {};
    let acknowledgement = noAcknowledgement();
    let rawNames = new Set();
    let namespaces = new Set();
    let used = false;
    const covered = [];
    const isRaw = (node) => {
      if (node?.type === "Identifier") return rawNames.has(node.name);
      return (
        node?.type === "MemberExpression" &&
        node.object.type === "Identifier" &&
        namespaces.has(node.object.name) &&
        rawExports.has(readStaticKey(node))
      );
    };
    const flag = (node) => {
      const [start, end] = node.range;
      if (covered.some(([from, to]) => from <= start && end <= to)) return;
      covered.push([start, end]);
      used = true;
      if (hasReason(acknowledgement, "rawSql")) return;
      context.report({
        node,
        message: `This migration writes SQL by hand, which kysely neither checks nor adapts to the dialect, so a typo or a dialect-specific statement only shows when a user's database runs it. Prefer the schema builder; if raw SQL is needed, ${acknowledgementHint("rawSql")}.`,
      });
    };
    return {
      Program(program) {
        acknowledgement = readAcknowledgement(program);
        const bindings = kyselyBindings(program);
        rawNames = new Set(
          [...bindings.named]
            .filter(([, imported]) => rawExports.has(imported))
            .map(([local]) => local),
        );
        namespaces = bindings.namespaces;
      },
      TaggedTemplateExpression(node) {
        if (isRaw(node.tag)) flag(node);
      },
      MemberExpression(node) {
        if (isRaw(node.object)) flag(node);
      },
      CallExpression(node) {
        if (isRaw(node.callee)) flag(node);
      },
      "Program:exit"() {
        reportStaleReason(context, acknowledgement, "rawSql", used);
      },
    };
  },
};
