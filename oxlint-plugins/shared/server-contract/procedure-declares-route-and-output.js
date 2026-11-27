import { readPropertyKey } from "../sdk/sdk-file.js";
import {
  exportedProcedureTrees,
  isServerContractFile,
  walkProcedures,
} from "./server-contract-file.js";

function routeProblem(chain) {
  const index = chain.methods.lastIndexOf("route");
  if (index === -1) return "missingRoute";
  const [route] = chain.calls[index]?.arguments ?? [];
  if (route?.type !== "ObjectExpression") return "routeIncomplete";
  const keys = new Set(
    route.properties
      .filter((property) => property.type === "Property")
      .map((property) => readPropertyKey(property)),
  );
  return keys.has("method") && keys.has("path") ? null : "routeIncomplete";
}

export const procedureDeclaresRouteAndOutput = {
  id: "procedure-declares-route-and-output",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every procedure of a server *.contract.ts to declare .route({ method, path }) and .output(schema).",
    },
    schema: [],
    messages: {
      missingOutput:
        "This procedure declares no `.output(schema)`, so its OpenAPI document shows no response and oasdiff cannot see a field removed from it. Chain `.output(<zod schema>)` onto it.",
      missingRoute:
        "This procedure declares no `.route({ method, path })`, so `OpenAPIHandler` serves it under a path derived from its key, which a rename would break for every app out there. Chain `.route({ method, path })` onto it.",
      routeIncomplete:
        "`.route()` takes an object literal naming both `method` and `path`, so the route an app calls is written in the contract and not derived from the procedure's key.",
    },
  },
  create(context) {
    if (!isServerContractFile(context.filename)) return {};
    return {
      Program(program) {
        for (const tree of exportedProcedureTrees(program)) {
          walkProcedures(tree, (node, chain) => {
            const problem = routeProblem(chain);
            if (problem !== null) context.report({ node, messageId: problem });
            if (!chain.methods.includes("output"))
              context.report({ node, messageId: "missingOutput" });
          });
        }
      },
    };
  },
};
