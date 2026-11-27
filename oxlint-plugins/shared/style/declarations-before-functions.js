import { hasFolder } from "../../kit/paths.js";
import {
  collectLoadTimeReferences,
  collectTypeofRoots,
  stripTypeWrappers,
} from "./load-time-references.js";

export const declarationsBeforeFunctions = {
  id: "declarations-before-functions",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep module-level types, data and declare blocks above the first function of their run.",
    },
    schema: [],
    messages: {
      declarationAfterCode:
        "{{declaration}} comes after {{opener}}, so whoever reads this file meets logic before the shapes and values behind it. Keep types, interfaces, enums, constant data and `declare` blocks together under the imports: move it above {{opener}}. It may stay lower only when it calls or wraps that code at load time, or when a side-effect statement has opened a fresh run.",
    },
  },
  create(context) {
    const isRouteFile = hasFolder(context.filename, "src/routes");
    return {
      Program(program) {
        let run = startRun();
        for (const statement of program.body) {
          const shape = readStatementShape(statement);
          if (shape.role === "boundary") run = startRun();
          if (shape.role === "code") recordCode(run, shape.names);
          if (shape.role !== "data" || !run.hasCode) continue;
          if (
            (isRouteFile && isRouteExport(statement)) ||
            usesRunAtLoadTime(shape, run)
          ) {
            for (const name of shape.names) run.valueNames.add(name);
            continue;
          }
          reportDeclarationAfterCode(context, statement, shape, run);
        }
      },
    };
  },
};

const callableFactoryNames = new Set([
  "memo",
  "forwardRef",
  "lazy",
  "createLink",
]);

const ignoredStatementTypes = new Set([
  "ImportDeclaration",
  "TSImportEqualsDeclaration",
  "ExportAllDeclaration",
  "TSExportAssignment",
  "TSNamespaceExportDeclaration",
  "EmptyStatement",
]);

const ignoredShape = { role: "ignored", names: [] };
const boundaryShape = { role: "boundary", names: [] };

function startRun() {
  return {
    hasCode: false,
    openerName: null,
    codeNames: new Set(),
    valueNames: new Set(),
  };
}

function recordCode(run, names) {
  if (!run.hasCode) {
    run.hasCode = true;
    run.openerName = names[0] ?? null;
  }
  for (const name of names) run.codeNames.add(name);
}

function reportDeclarationAfterCode(context, statement, shape, run) {
  const [name] = shape.names;
  context.report({
    node: statement,
    messageId: "declarationAfterCode",
    data: {
      declaration:
        name === undefined ? shape.label : `${shape.label} \`${name}\``,
      opener:
        run.openerName === null
          ? "the earliest function"
          : `\`${run.openerName}\``,
    },
  });
}

function readStatementShape(statement) {
  if (ignoredStatementTypes.has(statement.type)) return ignoredShape;
  switch (statement.type) {
    case "ExportNamedDeclaration":
      return readExportedShape(statement.declaration);
    case "ExportDefaultDeclaration":
      return readDefaultExportShape(statement.declaration);
    default:
      return readDeclarationShape(statement);
  }
}

function readExportedShape(declaration) {
  if (!declaration || ignoredStatementTypes.has(declaration.type))
    return ignoredShape;
  return readDeclarationShape(declaration);
}

function readDefaultExportShape(exported) {
  if (exported.type === "ClassDeclaration" && !exported.declare)
    return codeShape(listOwnName(exported));
  return isCallableExpression(exported) ? codeShape([]) : boundaryShape;
}

function readDeclarationShape(node) {
  const ownName = listOwnName(node);
  switch (node.type) {
    case "FunctionDeclaration":
      return codeShape(ownName);
    case "TSDeclareFunction":
    case "ClassDeclaration":
      return node.declare
        ? dataShape(node, "declare", ownName)
        : codeShape(ownName);
    case "VariableDeclaration":
      return readVariableShape(node);
    case "TSTypeAliasDeclaration":
      return dataShape(node, "type", ownName);
    case "TSInterfaceDeclaration":
      return dataShape(node, "interface", ownName);
    case "TSEnumDeclaration":
      return dataShape(node, "enum", ownName);
    case "TSModuleDeclaration":
    case "TSGlobalDeclaration":
      return dataShape(
        node,
        "declare block",
        isGlobalAugmentation(node) ? ["global"] : ownName,
      );
    default:
      return boundaryShape;
  }
}

function readVariableShape(node) {
  const names = collectBoundNames(node);
  const holdsOnlyCallables = node.declarations.every(
    ({ id, init }) => id.type === "Identifier" && isCallableExpression(init),
  );
  if (!node.declare && holdsOnlyCallables) return codeShape(names);
  return dataShape(node, node.kind, names);
}

function codeShape(names) {
  return { role: "code", names };
}

function dataShape(node, label, names) {
  return { role: "data", node, label, names };
}

function listOwnName(node) {
  return node.id?.type === "Identifier" ? [node.id.name] : [];
}

function isGlobalAugmentation(node) {
  return node.global === true || node.kind === "global";
}

function collectBoundNames(variableStatement) {
  const names = [];
  for (const { id } of variableStatement.declarations) {
    if (id.type === "Identifier") names.push(id.name);
  }
  return names;
}

function isCallableExpression(expression) {
  const node = stripTypeWrappers(expression);
  switch (node?.type) {
    case "ArrowFunctionExpression":
    case "FunctionExpression":
    case "ClassExpression":
      return true;
    case "ConditionalExpression":
      return (
        isCallableExpression(node.consequent) &&
        isCallableExpression(node.alternate)
      );
    case "CallExpression":
      return callableFactoryNames.has(readCalleeName(node.callee));
    default:
      return false;
  }
}

function readCalleeName(callee) {
  const target = stripTypeWrappers(callee);
  if (target?.type === "Identifier") return target.name;
  const isPlainMember =
    target?.type === "MemberExpression" &&
    !target.computed &&
    target.property.type === "Identifier";
  return isPlainMember ? target.property.name : null;
}

function isRouteExport(statement) {
  const declarator = findSoleExportedDeclarator(statement);
  if (declarator?.id.type !== "Identifier" || declarator.id.name !== "Route")
    return false;
  const configure = stripTypeWrappers(declarator.init);
  if (configure?.type !== "CallExpression") return false;
  const build = configure.callee;
  return (
    build.type === "CallExpression" &&
    isRouteFactoryName(readCalleeName(build.callee))
  );
}

function findSoleExportedDeclarator(statement) {
  if (statement.type !== "ExportNamedDeclaration") return null;
  const { declaration } = statement;
  if (declaration?.type !== "VariableDeclaration") return null;
  return declaration.declarations.length === 1
    ? declaration.declarations[0]
    : null;
}

function isRouteFactoryName(name) {
  const prefix = "create";
  if (typeof name !== "string" || !name.startsWith(prefix)) return false;
  if (!name.includes("Route", prefix.length)) return false;
  return [...name].every(isWordCharacter);
}

function isWordCharacter(character) {
  const code = character.charCodeAt(0);
  const inRange = (from, to) =>
    code >= from.charCodeAt(0) && code <= to.charCodeAt(0);
  return (
    inRange("a", "z") ||
    inRange("A", "Z") ||
    inRange("0", "9") ||
    character === "_"
  );
}

function usesRunAtLoadTime(shape, run) {
  const { node } = shape;
  switch (node.type) {
    case "TSTypeAliasDeclaration":
    case "TSInterfaceDeclaration":
      return sharesAName(collectTypeofRoots(node), [run.valueNames]);
    case "VariableDeclaration":
      if (node.declare) return false;
      return sharesAName(collectLoadTimeReferences(listInitializers(node)), [
        run.codeNames,
        run.valueNames,
      ]);
    case "TSEnumDeclaration":
      return sharesAName(
        collectLoadTimeReferences(listEnumInitializers(node)),
        [run.codeNames, run.valueNames],
      );
    default:
      return false;
  }
}

function listInitializers(variableStatement) {
  return variableStatement.declarations.flatMap(({ init }) =>
    init ? [init] : [],
  );
}

function listEnumInitializers(enumDeclaration) {
  return enumDeclaration.body.members.flatMap(({ initializer }) =>
    initializer ? [initializer] : [],
  );
}

function sharesAName(references, pools) {
  return [...references].some((name) => pools.some((pool) => pool.has(name)));
}
