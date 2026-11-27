import { toPosix } from "../../kit/paths.js";

const destructuredLabel = "<destructured>";

export const queriesAndMutationsExportOnlyHooks = {
  id: "queries-and-mutations-export-only-hooks",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict *.queries.ts and *.mutations.ts exports to use* hooks plus types.",
    },
    schema: [],
  },
  create(context) {
    const role = detectDataRole(toPosix(context.filename ?? ""));
    if (role === null) return {};
    return {
      Program(program) {
        for (const statement of program.body) {
          for (const binding of listExportedBindings(statement, context)) {
            if (binding.mayBeHook && startsLikeHook(binding.label)) continue;
            reportNonHookExport(context, binding, role);
          }
        }
      },
    };
  },
};

function detectDataRole(path) {
  for (const role of ["queries", "mutations"]) {
    if (path.endsWith(`.${role}.ts`) || path.endsWith(`.${role}.tsx`)) {
      return role;
    }
  }
  return null;
}

function* listExportedBindings(statement, context) {
  switch (statement.type) {
    case "ExportDefaultDeclaration":
      yield {
        node: statement.declaration ?? statement,
        label: "default",
        mayBeHook: false,
      };
      return;
    case "ExportAllDeclaration":
      if (statement.exportKind === "type") return;
      yield statement.exported
        ? {
            node: statement.exported,
            label: spellExportName(statement.exported, context),
            mayBeHook: false,
          }
        : { node: statement.source, label: "*", mayBeHook: false };
      return;
    case "ExportNamedDeclaration":
      if (statement.exportKind === "type") return;
      if (statement.declaration) {
        yield* listDeclaredBindings(statement.declaration, context);
      }
      for (const specifier of statement.specifiers) {
        if (specifier.exportKind === "type") continue;
        yield {
          node: specifier.exported,
          label: spellExportName(specifier.exported, context),
          mayBeHook: true,
        };
      }
      return;
    default:
      return;
  }
}

function* listDeclaredBindings(declaration, context) {
  if (
    declaration.type === "TSTypeAliasDeclaration" ||
    declaration.type === "TSInterfaceDeclaration"
  ) {
    return;
  }
  if (declaration.type === "VariableDeclaration") {
    for (const { id } of declaration.declarations) {
      const named = id.type === "Identifier";
      yield {
        node: id,
        label: named ? id.name : destructuredLabel,
        mayBeHook: named,
      };
    }
    return;
  }
  if (!declaration.id) {
    yield { node: declaration, label: destructuredLabel, mayBeHook: false };
    return;
  }
  yield {
    node: declaration.id,
    label: spellExportName(declaration.id, context),
    mayBeHook: true,
  };
}

function spellExportName(node, context) {
  if (node.type === "Identifier") return node.name;
  if (typeof node.value === "string") return node.value;
  return context.sourceCode.getText(node);
}

function startsLikeHook(name) {
  if (!name.startsWith("use")) return false;
  const fourth = name.charAt(3);
  return (fourth >= "A" && fourth <= "Z") || (fourth >= "0" && fourth <= "9");
}

function reportNonHookExport(context, { node, label }, role) {
  context.report({
    node,
    message: `"${label}" should not leave this *.${role}.ts file: its exports are limited to use* hooks plus types. Forcing callers through a hook keeps its cache key, retries and invalidation in play. Leave the value private next to the hook using it, or, when it makes no backend call, move it into the folder matching its role.`,
  });
}
