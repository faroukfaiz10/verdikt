import { locateInCoreModule } from "./core-module.js";

export const moduleClassIsCorePrefixed = {
  id: "module-class-is-core-prefixed",
  meta: {
    type: "problem",
    docs: {
      description:
        "Give each `@Module` class found in packages/core the `Core<PascalModule>Module` name.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    if (place === null || !place.isModuleFile) return {};
    const expectedName = spellCoreClassName(place.moduleName);
    return {
      ClassDeclaration(node) {
        if (!(node.decorators ?? []).some(isNestModuleCall)) return;
        if (node.id?.name === expectedName) return;
        reportMisnamedClass(context, node, place.moduleName, expectedName);
      },
    };
  },
};

function isNestModuleCall({ expression }) {
  if (expression.type !== "CallExpression") return false;
  const { callee } = expression;
  return callee.type === "Identifier" && callee.name === "Module";
}

function spellCoreClassName(moduleName) {
  let body = "";
  let startsWord = true;
  for (const char of moduleName) {
    if (char === "-") {
      startsWord = true;
      continue;
    }
    body += startsWord ? char.toUpperCase() : char;
    startsWord = false;
  }
  return `Core${body}Module`;
}

function reportMisnamedClass(context, node, moduleName, expectedName) {
  const actual =
    node.id === null || node.id === undefined
      ? "an anonymous class"
      : `\`${node.id.name}\``;
  context.report({
    node: node.id ?? node,
    message: `Core module \`${moduleName}\` decorates ${actual} with \`@Module\`, and that name breaks the convention: it ought to read \`${expectedName}\`. Thanks to the \`Core\` prefix, an \`imports\` list reveals at once which entries ship from \`packages/core\`. Call the class \`${expectedName}\` instead.`,
  });
}
