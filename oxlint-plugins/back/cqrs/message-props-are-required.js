import { readMessageFileKind } from "./cqrs-file.js";

export const messagePropsAreRequired = {
  id: "message-props-are-required",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid optional members in a *.query.ts or *.command.ts file: a field a message may lack is declared `T | null`.",
    },
    schema: [],
    messages: {
      optional:
        "A message carries every field: one it may lack is `T | null`, set by the input mapper at the boundary, so core never has to tell a forgotten field from an absent one.",
    },
  },
  create(context) {
    if (readMessageFileKind(context.filename) === null) return {};
    const check = (node) => {
      if (node.optional) context.report({ node, messageId: "optional" });
    };
    return {
      TSPropertySignature: check,
      PropertyDefinition: check,
      Identifier(node) {
        if (
          node.optional &&
          node.parent?.type !== "TSPropertySignature" &&
          node.parent?.type !== "PropertyDefinition"
        )
          check(node);
      },
    };
  },
};
