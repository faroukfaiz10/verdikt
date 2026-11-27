import {
  collectNamedImports,
  locateInServerSource,
  noImports,
  readDecoratorCall,
  readImportedName,
} from "./server-file.js";

const buses = new Set(["QueryBus", "CommandBus"]);

export const controllerInjectsOnlyBuses = {
  id: "controller-injects-only-buses",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require the constructor of a Nest controller in apps/server/src to inject only QueryBus or CommandBus from @nestjs/cqrs.",
    },
    schema: [],
    messages: {
      notABus:
        "A controller's constructor injects only `QueryBus` or `CommandBus` from `@nestjs/cqrs`, but `{{name}}` is {{what}}. A controller is the HTTP edge of a command or query: it builds the command or query and dispatches it on a bus, and the handler behind the bus is what reaches services and repositories. Dispatch through the bus instead.",
    },
  },
  create(context) {
    if (locateInServerSource(context.filename) === null) return {};
    let common = noImports();
    let cqrs = noImports();
    const visitClass = (node) => {
      const isController = (node.decorators ?? []).some(
        (decorator) =>
          readDecoratorCall(decorator, common)?.name === "Controller",
      );
      if (!isController) return;
      const constructor = node.body.body.find(
        (member) =>
          member.type === "MethodDefinition" && member.kind === "constructor",
      );
      if (constructor === undefined) return;
      for (const param of constructor.value.params) {
        const problem = describeParam(param, cqrs);
        if (problem !== null)
          context.report({ node: param, messageId: "notABus", data: problem });
      }
    };
    return {
      Program(program) {
        common = collectNamedImports(program, "@nestjs/common");
        cqrs = collectNamedImports(program, "@nestjs/cqrs");
      },
      ClassDeclaration: visitClass,
      ClassExpression: visitClass,
    };
  },
};

function describeParam(param, cqrs) {
  const target = param.type === "TSParameterProperty" ? param.parameter : param;
  const name = target.type === "Identifier" ? target.name : "this parameter";
  const decorators = [
    ...(param.decorators ?? []),
    ...(target === param ? [] : (target.decorators ?? [])),
  ];
  if (decorators.length > 0)
    return {
      name,
      what: "injected through a parameter decorator such as `@Inject`",
    };
  const annotation = target.typeAnnotation?.typeAnnotation;
  if (annotation?.type !== "TSTypeReference")
    return { name, what: "not typed with a bus class" };
  const typeName = annotation.typeName;
  const imported =
    typeName.type === "Identifier"
      ? readImportedName(typeName, cqrs)
      : typeName.type === "TSQualifiedName" &&
          typeName.left.type === "Identifier" &&
          cqrs.namespaces.has(typeName.left.name)
        ? typeName.right.name
        : null;
  if (imported !== null && buses.has(imported)) return null;
  return { name, what: `typed \`${spell(typeName)}\`` };
}

function spell(typeName) {
  if (typeName.type === "Identifier") return typeName.name;
  if (typeName.type === "TSQualifiedName")
    return `${spell(typeName.left)}.${typeName.right.name}`;
  return "an unknown type";
}
