import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";

import { readName } from "../../kit/ast.js";

const CONVERT =
  "When a platform or library API hands back `undefined`, convert it with `?? null` where the value enters our code.";
const INPUT_HINT =
  "If the type is an input the caller may leave out, name it `…Options`, `…Input`, `…Config`, `…Settings` or `…Params`, or write it inline as the parameter's type.";
const INPUT_NAME = /(Options|Input|Config|Settings|Params)$/;
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
const FUNCTION_TYPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "TSDeclareFunction",
  "TSEmptyBodyFunctionExpression",
  "TSMethodSignature",
  "TSFunctionType",
  "TSConstructorType",
  "TSCallSignatureDeclaration",
  "TSConstructSignatureDeclaration",
]);
const NAMED_OWNERS = new Set([
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
  "ClassDeclaration",
  "ClassExpression",
]);
const CLASS_MEMBERS = new Set([
  "MethodDefinition",
  "PropertyDefinition",
  "TSAbstractMethodDefinition",
  "TSAbstractPropertyDefinition",
  "AccessorProperty",
]);
const METHODS = new Set([
  "TSMethodSignature",
  "MethodDefinition",
  "TSAbstractMethodDefinition",
]);
const dependencyCache = new Map();

export const absenceIsNull = {
  id: "absence-is-null",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Write a missing value in data as `null`: no `undefined` in a data field or a return type, and no optional `?` member on a data type.",
    },
    schema: [],
    messages: {
      undefinedInData: `\`undefined\` in a data type says a value may be missing, and Verdikt writes absence in data as \`null\`. Write \`T | null\` instead. ${CONVERT} ${INPUT_HINT}`,
      undefinedInReturn:
        "A return type with `undefined` hands a missing value to the caller as `undefined`, and Verdikt writes absence as `null`. Return `T | null` and turn `undefined` into `null` with `?? null` before returning.",
      optionalProperty: `\`{{name}}?\` makes a data field optional, so a missing value reads as \`undefined\`, and Verdikt writes absence in data as \`null\`. Make it required and type it \`T | null\`. ${CONVERT} ${INPUT_HINT}`,
      optionalMethod: `\`{{name}}?()\` makes a method of a data type optional, so callers must test it for \`undefined\`. Make it required, with an implementation that does nothing where there is nothing to do, or type the member \`((…) => R) | null\`. ${INPUT_HINT}`,
    },
  },
  create(context) {
    if (isExemptFile(context.filename)) return {};
    const dependencies = readDependencies(context.filename);
    const thirdPartyNames = new Set();
    const report = (node, messageId, name) => {
      const position = classify(node, thirdPartyNames);
      if (position === "input") return;
      if (inThirdPartyContext(node, thirdPartyNames)) return;
      context.report({
        node,
        messageId: position === "return" ? "undefinedInReturn" : messageId,
        data: { name },
      });
    };
    const inspectMember = (node) => {
      if (!node.optional) return;
      report(
        node,
        METHODS.has(node.type) ? "optionalMethod" : "optionalProperty",
        memberName(node),
      );
    };
    return {
      Program(program) {
        for (const statement of program.body) {
          if (statement.type !== "ImportDeclaration") continue;
          if (!isThirdParty(statement.source.value, dependencies)) continue;
          for (const specifier of statement.specifiers)
            thirdPartyNames.add(specifier.local.name);
        }
      },
      TSUnionType(node) {
        for (const member of node.types) {
          if (member.type === "TSUndefinedKeyword")
            report(member, "undefinedInData");
        }
      },
      TSPropertySignature: inspectMember,
      TSMethodSignature: inspectMember,
      PropertyDefinition: inspectMember,
      TSAbstractPropertyDefinition: inspectMember,
      MethodDefinition: inspectMember,
      TSAbstractMethodDefinition: inspectMember,
    };
  },
};

function isExemptFile(filename) {
  return /\.spec\.tsx?$/.test(filename) || /\.d\.[cm]?ts$/.test(filename);
}

function classify(node, thirdPartyNames) {
  const isMember = node.type !== "TSUndefinedKeyword";
  let child = node;
  for (let current = node.parent; current; current = current.parent) {
    if (FUNCTION_TYPES.has(current.type)) {
      if (child === current.returnType) return isMember ? "data" : "return";
      if (current.params?.includes(child)) return "input";
    }
    if (current.type === "TSIndexSignature") return "input";
    if (current.type === "VariableDeclarator") return "input";
    if (
      current.type === "TSTypeReference" &&
      child === current.typeArguments &&
      isLibraryType(current.typeName, thirdPartyNames)
    )
      return "input";
    if (NAMED_OWNERS.has(current.type))
      return INPUT_NAME.test(current.id?.name ?? "") ? "input" : "data";
    child = current;
  }
  return "input";
}

function isLibraryType(typeName, thirdPartyNames) {
  const name = rootName(typeName);
  return name === "Record" || thirdPartyNames.has(name);
}

function inThirdPartyContext(node, thirdPartyNames) {
  let child = node;
  for (let current = node; current; current = current.parent) {
    if (CLASS_MEMBERS.has(current.type) && current.override) return true;
    if (
      (current.type === "ClassDeclaration" ||
        current.type === "ClassExpression") &&
      classHasThirdPartyParent(current, thirdPartyNames)
    )
      return true;
    if (
      (current.type === "CallExpression" || current.type === "NewExpression") &&
      current.arguments.includes(child) &&
      thirdPartyNames.has(rootName(current.callee))
    )
      return true;
    if (
      current.type === "VariableDeclarator" &&
      child === current.init &&
      isTypedAgainst(current.id.typeAnnotation?.typeAnnotation, thirdPartyNames)
    )
      return true;
    if (
      (current.type === "TSSatisfiesExpression" ||
        current.type === "TSAsExpression") &&
      child === current.expression &&
      isTypedAgainst(current.typeAnnotation, thirdPartyNames)
    )
      return true;
    child = current;
  }
  return false;
}

function isTypedAgainst(type, thirdPartyNames) {
  return (
    type?.type === "TSTypeReference" &&
    thirdPartyNames.has(rootName(type.typeName))
  );
}

function classHasThirdPartyParent(classNode, thirdPartyNames) {
  const parents = [
    classNode.superClass,
    ...(classNode.implements ?? []).map((clause) => clause.expression),
  ];
  return parents.some((parent) => thirdPartyNames.has(rootName(parent)));
}

function memberName(node) {
  return node.computed ? "[computed]" : String(readName(node.key));
}

function rootName(node) {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "MemberExpression") return rootName(node.object);
  if (node?.type === "TSQualifiedName") return rootName(node.left);
  return null;
}

function isThirdParty(source, dependencies) {
  if (source.startsWith("node:")) return true;
  if (/^(\.|\/|~|#|@\/)/.test(source)) return false;
  const parts = source.split("/");
  const name = source.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
  return dependencies.has(name);
}

function readDependencies(filename) {
  const start = dirname(
    isAbsolute(filename) ? filename : resolve(process.cwd(), filename),
  );
  for (let directory = start; ; directory = dirname(directory)) {
    const manifest = join(directory, "package.json");
    if (existsSync(manifest)) return dependenciesOf(manifest);
    if (dirname(directory) === directory) return new Set();
  }
}

function dependenciesOf(manifest) {
  if (dependencyCache.has(manifest)) return dependencyCache.get(manifest);
  const json = JSON.parse(readFileSync(manifest, "utf8"));
  const names = new Set();
  for (const field of DEPENDENCY_FIELDS) {
    for (const [name, version] of Object.entries(json[field] ?? {})) {
      if (!String(version).startsWith("workspace:")) names.add(name);
    }
  }
  dependencyCache.set(manifest, names);
  return names;
}
