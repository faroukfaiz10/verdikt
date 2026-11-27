export const noTypeOnlyDiParam = {
  id: "no-type-only-di-param",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject constructor parameters of decorated classes typed with a name that only a type import brings in.",
    },
    schema: [],
    messages: {
      erasedDependency:
        "The constructor parameter typed {{type}} relies on a type-only import, but its class is decorated. Nest reads the runtime class from decorator metadata; once the import is erased that class is gone and the dependency arrives as undefined, which neither tsc nor mocked unit tests reveal. Either turn {{root}} into a regular value import, put @Inject(TOKEN) on the parameter when a token provides it, or remove the decorator from the class if nothing but a factory instantiates it with new.",
    },
  },
  create(context) {
    let typeOnlyNames = new Set();
    return {
      Program(program) {
        typeOnlyNames = collectTypeOnlyImports(program);
      },
      ClassDeclaration(node) {
        if (typeOnlyNames.size === 0 || !node.decorators?.length) return;
        for (const param of listInjectedParams(node)) {
          const erased = describeErasedType(param, typeOnlyNames);
          if (!erased) continue;
          context.report({
            node: erased.identifier,
            messageId: "erasedDependency",
            data: { type: erased.spelled, root: erased.root },
          });
        }
      },
    };
  },
};

function collectTypeOnlyImports(program) {
  const names = new Set();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers) {
      const typeOnly =
        statement.importKind === "type" || specifier.importKind === "type";
      if (typeOnly) names.add(specifier.local.name);
    }
  }
  return names;
}

function listInjectedParams(classNode) {
  for (const member of classNode.body.body) {
    if (member.type === "MethodDefinition" && member.kind === "constructor") {
      return member.value.params;
    }
  }
  return [];
}

function describeErasedType(param, typeOnlyNames) {
  const identifier =
    param.type === "TSParameterProperty" ? param.parameter : param;
  if (listDecorators(param, identifier).some(isInjectDecorator)) {
    return undefined;
  }
  const annotation = identifier.typeAnnotation?.typeAnnotation;
  if (annotation?.type !== "TSTypeReference") return undefined;
  const parts = spellTypeName(annotation.typeName);
  if (parts.length === 0 || !typeOnlyNames.has(parts[0])) return undefined;
  return { identifier, spelled: parts.join("."), root: parts[0] };
}

function listDecorators(param, identifier) {
  const own = param.decorators ?? [];
  if (identifier === param) return own;
  return [...own, ...(identifier.decorators ?? [])];
}

function isInjectDecorator(decorator) {
  const call = decorator.expression;
  if (call?.type !== "CallExpression") return false;
  return (
    call.callee.type === "Identifier" && call.callee.name.startsWith("Inject")
  );
}

function spellTypeName(typeName) {
  switch (typeName.type) {
    case "Identifier":
      return [typeName.name];
    case "TSQualifiedName":
      return [...spellTypeName(typeName.left), typeName.right.name];
    default:
      return [];
  }
}
