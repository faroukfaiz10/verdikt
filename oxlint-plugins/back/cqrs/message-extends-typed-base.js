import {
  collectImportSources,
  isFromCqrs,
  messageKinds,
  readMessageFileKind,
  typeArgumentsOf,
} from "./cqrs-file.js";

const untypedResults = new Set(["TSAnyKeyword", "TSUnknownKeyword"]);

export const messageExtendsTypedBase = {
  id: "message-extends-typed-base",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every class of a *.query.ts file to extend Query<T>, and of a *.command.ts file to extend Command<T>, from @nestjs/cqrs, with a result type that is neither any nor unknown.",
    },
    schema: [],
    messages: {
      notExtending:
        "`{{name}}` is a {{kind}}, so it extends `{{base}}<Result>` from `@nestjs/cqrs`: the bus reads the result type from that base, and `bus.execute(new {{name}}(...))` then returns it without a cast. Implementing `{{legacy}}` or extending something else leaves the result `any`.",
      missingResult:
        "`{{name}}` extends `{{base}}` without its result type, which leaves `bus.execute()` returning `unknown`. Write `extends {{base}}<Result>` with the type its handler returns.",
      untypedResult:
        "`{{name}}` declares `{{base}}<{{result}}>`, which tells the bus nothing about what it returns. Name the real result type, such as a response DTO or `null`.",
    },
  },
  create(context) {
    const kind = readMessageFileKind(context.filename);
    if (kind === null) return {};
    const { base, legacyInterface } = messageKinds[kind];
    let sources = new Map();
    return {
      Program(program) {
        sources = collectImportSources(program);
      },
      ClassDeclaration(node) {
        const name = node.id?.name ?? "(unnamed class)";
        const data = { name, kind, base, legacy: legacyInterface };
        const superClass = node.superClass;
        if (
          superClass?.type !== "Identifier" ||
          !isFromCqrs(sources, superClass.name, base)
        ) {
          context.report({
            node: node.id ?? node,
            messageId: "notExtending",
            data,
          });
          return;
        }
        const [result] = typeArgumentsOf({
          typeArguments: node.superTypeArguments ?? node.superTypeParameters,
        });
        if (result === undefined) {
          context.report({
            node: superClass,
            messageId: "missingResult",
            data,
          });
          return;
        }
        if (untypedResults.has(result.type))
          context.report({
            node: result,
            messageId: "untypedResult",
            data: {
              ...data,
              result: result.type === "TSAnyKeyword" ? "any" : "unknown",
            },
          });
      },
    };
  },
};
