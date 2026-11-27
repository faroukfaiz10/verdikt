import { segments } from "../../kit/paths.js";
import { isProviderFactory } from "./provider-object.js";

export const noMoreThanTwoPositionalParams = {
  id: "no-more-than-two-positional-params",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Ask a function with three or more positional parameters to accept a single options object.",
    },
    schema: [],
    messages: {
      tooManyPositional:
        "This function takes {{count}} positional parameters. Once there are more than two, a caller can mix up their order and no type error will flag it. Accept a single options object instead and give each value a named field. Signatures Nest fills in are left alone: class constructors, functions with a decorated parameter, and useFactory providers inside *.module.ts files.",
    },
  },
  create(context) {
    const factoriesAreExempt = isNestModuleFile(context.filename);

    function reportLongSignature(fn) {
      if (!fn.body || !exceedsPositionalLimit(fn)) return;
      if (isFilledByNest(fn, factoriesAreExempt)) return;
      context.report({
        node: fn,
        messageId: "tooManyPositional",
        data: { count: String(fn.params.length) },
      });
    }

    return {
      FunctionDeclaration: reportLongSignature,
      FunctionExpression: reportLongSignature,
      ArrowFunctionExpression: reportLongSignature,
    };
  },
};

function isNestModuleFile(filename) {
  const fileName = segments(filename).at(-1) ?? "";
  return fileName.endsWith(".module.ts");
}

function exceedsPositionalLimit(fn) {
  return fn.params.length > 2;
}

function isFilledByNest(fn, factoriesAreExempt) {
  if (isClassConstructor(fn)) return true;
  if (fn.params.some(carriesDecorator)) return true;
  return factoriesAreExempt && isProviderFactory(fn);
}

function isClassConstructor(fn) {
  const method = fn.parent;
  return method?.type === "MethodDefinition" && method.kind === "constructor";
}

function carriesDecorator(param) {
  const wrapped =
    param.type === "TSParameterProperty" ? param.parameter : undefined;
  return countDecorators(param) + countDecorators(wrapped) > 0;
}

function countDecorators(node) {
  return node?.decorators?.length ?? 0;
}
