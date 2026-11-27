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
  const properties = route.properties.filter(
    (property) => property.type === "Property",
  );
  const keys = new Set(properties.map((property) => readPropertyKey(property)));
  if (!keys.has("method") || !keys.has("path")) return "routeIncomplete";
  const path = properties.find(
    (property) => readPropertyKey(property) === "path",
  )?.value;
  return /[{:]/.test(literalText(path)) ? "pathParameter" : null;
}

function literalText(node) {
  if (node?.type === "Literal" && typeof node.value === "string")
    return node.value;
  if (node?.type === "TemplateLiteral")
    return node.quasis.map((quasi) => quasi.value.cooked ?? "").join("");
  return "";
}

export const procedureDeclaresRouteAndOutput = {
  id: "procedure-declares-route-and-output",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every procedure of a server *.contract.ts to declare .route({ method, path }) with a fixed path and .output(schema).",
    },
    schema: [],
    messages: {
      missingOutput:
        "This procedure declares no `.output(schema)`, so its OpenAPI document shows no response and oasdiff cannot see a field removed from it. Chain `.output(<zod schema>)` onto it.",
      missingRoute:
        "This procedure declares no `.route({ method, path })`, so `OpenAPIHandler` serves it under a path derived from its key, which a rename would break for every app out there. Chain `.route({ method, path })` onto it.",
      pathParameter:
        "A route path takes no parameter, neither `{id}` nor `:id`: every route of the contract is a fixed path under `/`, and what identifies the target goes in the procedure's `.input(schema)`, which the OpenAPI document describes and oasdiff checks. Write a fixed path and add the field to the input.",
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
