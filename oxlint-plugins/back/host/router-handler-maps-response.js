import { isSpecFile, locateInHostSource } from "./host-file.js";
import {
  isStreamProcedure,
  readProcedure,
  unwrapReturned,
} from "./router-handler.js";

const mapperSource = (namespace) =>
  `@repo/host/rpc/mappers/${toKebabCase(namespace)}.mapper`;

function toKebabCase(name) {
  return name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export const routerHandlerMapsResponse = {
  id: "router-handler-maps-response",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every non-stream .handler() of an rpc/*.router.ts to build its message and map its result with mappers imported from rpc/mappers/<module>.mapper, and forbid turning off oRPC's output validation anywhere in rpc/.",
    },
    schema: [],
    messages: {
      notMapped:
        "Return the core result through the mapper of `{{namespace}}`, as in `return toX(await context.queryBus.execute(...))`, so the contract stays a projection of core that a strict mapper builds field by field.",
      wrongMapper:
        "`{{name}}` is not imported from `{{expected}}`. Each procedure of `{{namespace}}` maps its result with a function of that module's mapper file, so the projection of each module reads in one place. To reuse the projection of another module, re-export its mapper from `{{expected}}` under an alias and import it from there.",
      outputValidation:
        "oRPC checks every output against the contract's strict schema, which is what catches a mapper that drifts from it. Never set `disableOutputValidation`.",
    },
  },
  create(context) {
    const place = locateInHostSource(context.filename);
    if (
      place === null ||
      place.folders[0] !== "rpc" ||
      isSpecFile(place.fileName)
    )
      return {};
    const isRouter =
      place.folders.length === 1 && place.fileName.endsWith(".router.ts");
    let imports = new Map();
    return {
      Program(program) {
        imports = collectImports(program);
      },
      Property(node) {
        if (!node.computed && readKey(node) === "disableOutputValidation")
          context.report({ node, messageId: "outputValidation" });
      },
      CallExpression(node) {
        if (!isRouter) return;
        const procedure = readProcedure(node);
        if (procedure === null || isStreamProcedure(procedure.name)) return;
        const callback = node.arguments[0];
        if (
          callback?.type !== "ArrowFunctionExpression" &&
          callback?.type !== "FunctionExpression"
        )
          return;
        const namespace = procedure.namespace ?? "?";
        const returned = unwrapReturned(callback);
        if (
          returned?.type !== "CallExpression" ||
          returned.callee.type !== "Identifier"
        ) {
          context.report({
            node: returned ?? callback.body,
            messageId: "notMapped",
            data: { namespace },
          });
          return;
        }
        const expected = mapperSource(namespace);
        for (const mapper of [returned.callee, inputMapperOf(returned)]) {
          if (mapper === null || imports.get(mapper.name) === expected)
            continue;
          context.report({
            node: mapper,
            messageId: "wrongMapper",
            data: { name: mapper.name, expected, namespace },
          });
        }
      },
    };
  },
};

function inputMapperOf(mapped) {
  const [awaited] = mapped.arguments;
  const execute = awaited?.type === "AwaitExpression" ? awaited.argument : null;
  const [built] = execute?.type === "CallExpression" ? execute.arguments : [];
  return built?.type === "CallExpression" && built.callee.type === "Identifier"
    ? built.callee
    : null;
}

function readKey(property) {
  if (property.key.type === "Identifier") return property.key.name;
  if (property.key.type === "Literal") return String(property.key.value);
  return null;
}

function collectImports(program) {
  const imports = new Map();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers)
      imports.set(specifier.local.name, statement.source.value);
  }
  return imports;
}
