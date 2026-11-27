import {
  collectNamedImports,
  isEdgeController,
  listClasses,
  locateInServerSource,
  noImports,
  readDecoratorCall,
  routeDecorators,
} from "./server-file.js";

export const controllerDeclaresOneExecuteRoute = {
  id: "controller-declares-one-execute-route",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a controller under a commands/ or queries/ folder of apps/server/src to declare exactly one HTTP route, on a method named execute.",
    },
    schema: [],
    messages: {
      noRoute:
        "This controller declares no HTTP route. A controller under `commands/` or `queries/` is the HTTP edge of one command or query, so give it one method named `execute` decorated with a route decorator from `@nestjs/common` (`@Get`, `@Post`, ...), or move the file out of that folder if it is not an edge.",
      secondRoute:
        "This controller already declares an HTTP route, and a controller under `commands/` or `queries/` is the edge of a single command or query. Move this route into a controller of its own, next to the command or query it dispatches.",
      notExecute:
        "The route method is named `{{name}}`, but the one route of a command or query controller is always named `execute`, like the handler it dispatches to. Rename it `execute`.",
    },
  },
  create(context) {
    const place = locateInServerSource(context.filename);
    if (place === null || !isEdgeController(place)) return {};
    let bindings = noImports();
    const routes = [];
    return {
      Program(program) {
        bindings = collectNamedImports(program, "@nestjs/common");
      },
      MethodDefinition(node) {
        const isRoute = (node.decorators ?? []).some((decorator) => {
          const call = readDecoratorCall(decorator, bindings);
          return call !== null && routeDecorators.has(call.name);
        });
        if (isRoute) routes.push(node);
      },
      "Program:exit"(program) {
        if (routes.length === 0) {
          context.report({
            node: listClasses(program)[0] ?? program,
            messageId: "noRoute",
          });
          return;
        }
        for (const [index, method] of routes.entries()) {
          const name = readMethodName(method);
          if (name !== "execute")
            context.report({
              node: method.key,
              messageId: "notExecute",
              data: { name: name ?? "a computed key" },
            });
          if (index > 0)
            context.report({ node: method.key, messageId: "secondRoute" });
        }
      },
    };
  },
};

function readMethodName(method) {
  if (method.computed) {
    return method.key.type === "Literal" && typeof method.key.value === "string"
      ? method.key.value
      : null;
  }
  if (method.key.type === "PrivateIdentifier") return `#${method.key.name}`;
  return method.key.type === "Identifier" ? method.key.name : null;
}
