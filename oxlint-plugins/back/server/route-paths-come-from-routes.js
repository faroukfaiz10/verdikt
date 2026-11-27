import { readStaticKey } from "../../kit/ast.js";
import {
  collectNamedImports,
  isSpecFile,
  locateInServerSource,
  noImports,
  readDecoratorCall,
  routeDecorators,
} from "./server-file.js";

const routesModule = "~/app.routes";

export const routePathsComeFromRoutes = {
  id: "route-paths-come-from-routes",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require the paths given to @Controller and the route decorators in apps/server/src to be keys of the routes object exported by ~/app.routes.",
    },
    schema: [],
    messages: {
      inlinePath:
        "`@{{name}}` receives an inline path, but every path the server answers is a key of the `routes` object exported by `~/app.routes`, so the URLs live in one list that clients and tests can read. Add the path to `routes` and pass it as `routes.<key>`, for example `@Get(routes.health)`, or pass no argument.",
    },
  },
  create(context) {
    const place = locateInServerSource(context.filename);
    if (place === null || isSpecFile(place.fileName)) return {};
    let common = noImports();
    let routes = noImports();
    return {
      Program(program) {
        common = collectNamedImports(program, "@nestjs/common");
        routes = collectNamedImports(program, routesModule);
      },
      Decorator(node) {
        const call = readDecoratorCall(node, common);
        if (call === null || call.args === null) return;
        if (call.name !== "Controller" && !routeDecorators.has(call.name))
          return;
        const [path] = call.args;
        if (path === undefined) return;
        const fromRoutes =
          call.name === "Controller" && path.type === "ObjectExpression"
            ? readsObjectPath(path, routes)
            : readsPaths(path, routes);
        if (!fromRoutes)
          context.report({
            node: path,
            messageId: "inlinePath",
            data: { name: call.name },
          });
      },
    };
  },
};

function readsObjectPath(options, routes) {
  return options.properties.every((property) => {
    if (property.type !== "Property") return false;
    if (property.computed) return false;
    const key =
      property.key.type === "Identifier"
        ? property.key.name
        : property.key.value;
    return key !== "path" || readsPaths(property.value, routes);
  });
}

function readsPaths(node, routes) {
  if (node.type === "ArrayExpression")
    return (
      node.elements.length > 0 &&
      node.elements.every(
        (element) => element !== null && readsRoute(element, routes),
      )
    );
  return readsRoute(node, routes);
}

function readsRoute(node, routes) {
  if (node.type !== "MemberExpression" || readStaticKey(node) === null)
    return false;
  const { object } = node;
  if (object.type === "Identifier")
    return routes.locals.get(object.name) === "routes";
  return (
    object.type === "MemberExpression" &&
    object.object.type === "Identifier" &&
    routes.namespaces.has(object.object.name) &&
    readStaticKey(object) === "routes"
  );
}
