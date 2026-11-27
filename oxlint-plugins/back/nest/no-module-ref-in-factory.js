import { findNamedProperty, isProviderFactory } from "./provider-object.js";

export const noModuleRefInFactory = {
  id: "no-module-ref-in-factory",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid ModuleRef lookups from a provider's useFactory, where Nest hands back half-built instances.",
    },
    schema: [],
    messages: {
      lookupDuringFactory:
        "{{call}} is called from a provider's useFactory. Nest invokes factories before the module has finished building, so ModuleRef answers with a stand-in whose fields are all undefined, and nothing fails until runtime. Add the dependency to the inject array of the provider and take it as a factory argument.",
    },
  },
  create(context) {
    return {
      MemberExpression(member) {
        const call = member.parent;
        if (call?.type !== "CallExpression" || call.callee !== member) return;
        const method = readLookupMethod(member);
        if (method === undefined) return;
        const variable = resolveReceiver(context.sourceCode, member.object);
        const parameter = variable && locateFactoryParameter(variable);
        if (!parameter || !standsForModuleRef(parameter)) return;
        context.report({
          node: call,
          messageId: "lookupDuringFactory",
          data: { call: `${member.object.name}.${method}(...)` },
        });
      },
    };
  },
};

function readLookupMethod(member) {
  if (member.computed || member.object.type !== "Identifier") return undefined;
  const { property } = member;
  if (property.type !== "Identifier") return undefined;
  return property.name === "get" || property.name === "resolve"
    ? property.name
    : undefined;
}

function resolveReceiver(sourceCode, identifier) {
  const scope = sourceCode.getScope(identifier);
  const reference = scope.references.find(
    (candidate) => candidate.identifier === identifier,
  );
  return reference?.resolved ?? undefined;
}

function locateFactoryParameter(variable) {
  if (variable.defs.length !== 1) return undefined;
  const [definition] = variable.defs;
  if (definition.type !== "Parameter") return undefined;
  const factory = definition.node;
  if (!isProviderFactory(factory)) return undefined;
  const position = factory.params.findIndex(
    (param) => readParameterIdentifier(param) === definition.name,
  );
  if (position === -1) return undefined;
  return { factory, position, identifier: definition.name };
}

function readParameterIdentifier(param) {
  switch (param.type) {
    case "Identifier":
      return param;
    case "AssignmentPattern":
      return param.left.type === "Identifier" ? param.left : undefined;
    case "TSParameterProperty":
      return readParameterIdentifier(param.parameter);
    default:
      return undefined;
  }
}

function standsForModuleRef({ factory, position, identifier }) {
  if (identifier.name === "moduleRef") return true;
  if (isAnnotatedAsModuleRef(identifier)) return true;
  const provider = factory.parent.parent;
  return listInjectTokenNames(provider)[position] === "ModuleRef";
}

function isAnnotatedAsModuleRef(identifier) {
  const annotation = identifier.typeAnnotation?.typeAnnotation;
  if (annotation?.type !== "TSTypeReference") return false;
  return readLastTypeSegment(annotation.typeName) === "ModuleRef";
}

function readLastTypeSegment(typeName) {
  if (typeName.type === "TSQualifiedName") return typeName.right.name;
  return typeName.type === "Identifier" ? typeName.name : undefined;
}

function listInjectTokenNames(provider) {
  const injectList = findNamedProperty(provider, "inject")?.value;
  if (injectList?.type !== "ArrayExpression") return [];
  return injectList.elements.map((token) =>
    token?.type === "Identifier" ? token.name : undefined,
  );
}
