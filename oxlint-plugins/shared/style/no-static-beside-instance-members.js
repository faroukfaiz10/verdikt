import { hasFolder } from "../../kit/paths.js";

export const noStaticBesideInstanceMembers = {
  id: "no-static-beside-instance-members",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep statics off classes that already work through instances, outside domain building blocks.",
    },
    schema: [],
    messages: {
      staticOnInstanceClass:
        "{{member}} lives on {{owner}}, which already has instance members. A static that never reads `this` earns nothing there: it swells what the type exposes and makes every caller retype the class name. Make it a `private` method of the instance (or, for a constant, a `private readonly` field) and call it through `this`. Statics remain welcome on `@Module()` classes, React components, exceptions, domain base classes and classes holding nothing but statics.",
    },
  },
  create(context) {
    if (hasFolder(context.filename, "packages/core/src/libs")) return {};
    const inspectClass = (classNode) =>
      reportStaticsBesideInstanceMembers(context, classNode);
    return { ClassDeclaration: inspectClass, ClassExpression: inspectClass };
  },
};

const staticFriendlySuffixes = [
  "Entity",
  "Aggregate",
  "AggregateRoot",
  "ValueObject",
  "VO",
  "Exception",
  "ExceptionBase",
  "Error",
  "Component",
  "PureComponent",
];

const instanceMemberTypes = new Set([
  "MethodDefinition",
  "PropertyDefinition",
  "AccessorProperty",
]);
const flaggedStaticTypes = new Set(["MethodDefinition", "PropertyDefinition"]);

function reportStaticsBesideInstanceMembers(context, classNode) {
  if (keepsItsStatics(classNode)) return;
  const members = classNode.body.body;
  if (!members.some(isInstanceMember)) return;
  const owner = classNode.id
    ? `\`${classNode.id.name}\``
    : "this anonymous class";
  for (const member of members) {
    if (!member.static || !flaggedStaticTypes.has(member.type)) continue;
    context.report({
      node: member,
      messageId: "staticOnInstanceClass",
      data: { member: describeStaticMember(member), owner },
    });
  }
}

function keepsItsStatics(classNode) {
  if (endsWithFriendlySuffix(classNode.id?.name)) return true;
  if (endsWithFriendlySuffix(readSuperclassName(classNode.superClass)))
    return true;
  return (classNode.decorators ?? []).some(isModuleDecorator);
}

function endsWithFriendlySuffix(name) {
  if (typeof name !== "string") return false;
  return staticFriendlySuffixes.some((suffix) => name.endsWith(suffix));
}

function readSuperclassName(superClass) {
  if (superClass?.type === "Identifier") return superClass.name;
  const isPlainMember =
    superClass?.type === "MemberExpression" &&
    !superClass.computed &&
    superClass.property.type === "Identifier";
  return isPlainMember ? superClass.property.name : null;
}

function isModuleDecorator(decorator) {
  const { expression } = decorator;
  const target =
    expression.type === "CallExpression" ? expression.callee : expression;
  return target.type === "Identifier" && target.name === "Module";
}

function isInstanceMember(member) {
  return !member.static && instanceMemberTypes.has(member.type);
}

function describeStaticMember(member) {
  const { key } = member;
  if (member.computed) return "A computed static member";
  switch (key.type) {
    case "Identifier":
      return `The static \`${key.name}\``;
    case "PrivateIdentifier":
      return `The static \`#${key.name}\``;
    case "Literal":
      return `The static \`${String(key.value)}\``;
    default:
      return "A computed static member";
  }
}
