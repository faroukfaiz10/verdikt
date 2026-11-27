import {
  exportedConstInits,
  locateContractFile,
  walkContractTree,
} from "./sdk-file.js";

export const procedureDeclaresAnOutput = {
  id: "procedure-declares-an-output",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every oRPC procedure of a *.contract.ts to declare .output(schema).",
    },
    schema: [],
    messages: {
      missingOutput:
        "This procedure declares no `.output(schema)`, so the UI client types its result as `unknown` and nothing checks what the host sends back. Chain `.output(<zod schema>)` onto it.",
    },
  },
  create(context) {
    if (locateContractFile(context.filename) === null) return {};
    return {
      Program(program) {
        for (const { init } of exportedConstInits(program)) {
          walkContractTree(init, {
            onProcedure(node, chain) {
              if (chain.methods.includes("output")) return;
              context.report({ node, messageId: "missingOutput" });
            },
          });
        }
      },
    };
  },
};
