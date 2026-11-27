import {
  messageKinds,
  readHandlerDecorator,
  typeArgumentsOf,
} from "./cqrs-file.js";

export const handlerMatchesItsMessage = {
  id: "handler-matches-its-message",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a class decorated @QueryHandler(X) to implement IQueryHandler<X>, and one decorated @CommandHandler(X) to implement ICommandHandler<X>, with no result type of its own.",
    },
    schema: [],
    messages: {
      noMessage:
        "`@{{decorator}}()` names its {{kind}} class directly, as in `@{{decorator}}(GetHostInfo{{suffix}})`, so the bus and this rule can tell which message the handler answers.",
      missingInterface:
        "`{{name}}` is decorated `@{{decorator}}({{message}})`, so it implements `{{handlerInterface}}<{{message}}>`: the interface takes the result type from the message and checks that `execute` returns it.",
      wrongMessage:
        "`{{name}}` answers `{{message}}` but implements `{{handlerInterface}}<{{declared}}>`. Make both name the same {{kind}}, or the result `execute` is checked against belongs to another message.",
      explicitResult:
        "`{{handlerInterface}}<{{message}}, ...>` restates the result type, which `{{message}}` already declares through its base class. Drop the second type argument so the two cannot drift apart.",
    },
  },
  create(context) {
    return {
      ClassDeclaration(node) {
        const handler = readHandlerDecorator(node);
        if (handler === null) return;
        const { kind, message, decorator } = handler;
        const {
          decorator: decoratorName,
          handlerInterface,
          base,
        } = messageKinds[kind];
        const data = {
          name: node.id?.name ?? "(unnamed class)",
          kind,
          decorator: decoratorName,
          handlerInterface,
          message: message ?? "",
          suffix: base,
        };
        if (message === null) {
          context.report({ node: decorator, messageId: "noMessage", data });
          return;
        }
        const clause = (node.implements ?? []).find(
          (candidate) =>
            candidate.expression.type === "Identifier" &&
            candidate.expression.name === handlerInterface,
        );
        if (clause === undefined) {
          context.report({
            node: node.id ?? node,
            messageId: "missingInterface",
            data,
          });
          return;
        }
        const [declared, result] = typeArgumentsOf(clause);
        const declaredName =
          declared?.type === "TSTypeReference" &&
          declared.typeName.type === "Identifier"
            ? declared.typeName.name
            : null;
        if (declaredName !== message) {
          context.report({
            node: clause,
            messageId:
              declared === undefined ? "missingInterface" : "wrongMessage",
            data: { ...data, declared: declaredName ?? "?" },
          });
          return;
        }
        if (result !== undefined)
          context.report({ node: result, messageId: "explicitResult", data });
      },
    };
  },
};
