import { suite } from "../../kit/cases.js";
import { handlerMatchesItsMessage as rule } from "./handler-matches-its-message.js";

const file =
  "/work/verdikt/packages/core/src/modules/system/queries/get-host-info/get-host-info.query-handler.ts";
const head = `import { CommandHandler, type ICommandHandler, type IQueryHandler, QueryHandler } from "@nestjs/cqrs";\nimport { GetHostInfoQuery } from "./get-host-info.query";\nimport { OpenTerminalCommand } from "./open-terminal.command";\n`;
const says = {
  noMessage: /names its \w+ class directly/,
  missingInterface: (iface, message) =>
    new RegExp(`so it implements \`${iface}<${message}>\``),
  wrongMessage: (message, declared) =>
    new RegExp(`answers \`${message}\` but implements \`\\w+<${declared}>\``),
  explicitResult: /restates the result type/,
};

suite(rule, {
  accepts: [
    {
      title: "a query handler implementing the interface of its query",
      file,
      source: `${head}@QueryHandler(GetHostInfoQuery)\nexport class GetHostInfoQueryHandler implements IQueryHandler<GetHostInfoQuery> {}\n`,
    },
    {
      title: "a command handler implementing the interface of its command",
      file,
      source: `${head}@CommandHandler(OpenTerminalCommand)\nexport class OpenTerminalCommandHandler implements ICommandHandler<OpenTerminalCommand> {}\n`,
    },
    {
      title: "a class with no handler decorator",
      file,
      source: `${head}export class Helper implements IQueryHandler<GetHostInfoQuery, string> {}\n`,
    },
  ],
  rejects: [
    {
      title: "a query handler with no interface",
      file,
      source: `${head}@QueryHandler(GetHostInfoQuery)\nexport class GetHostInfoQueryHandler {}\n`,
      problems: [
        { says: says.missingInterface("IQueryHandler", "GetHostInfoQuery") },
      ],
    },
    {
      title: "a query handler implementing the command interface",
      file,
      source: `${head}@QueryHandler(GetHostInfoQuery)\nexport class GetHostInfoQueryHandler implements ICommandHandler<GetHostInfoQuery> {}\n`,
      problems: [
        { says: says.missingInterface("IQueryHandler", "GetHostInfoQuery") },
      ],
    },
    {
      title: "a query handler implementing the interface without a message",
      file,
      source: `${head}@QueryHandler(GetHostInfoQuery)\nexport class GetHostInfoQueryHandler implements IQueryHandler {}\n`,
      problems: [
        { says: says.missingInterface("IQueryHandler", "GetHostInfoQuery") },
      ],
    },
    {
      title: "a command handler implementing the interface of another command",
      file,
      source: `${head}@CommandHandler(OpenTerminalCommand)\nexport class OpenTerminalCommandHandler implements ICommandHandler<CloseTerminalCommand> {}\n`,
      problems: [
        {
          says: says.wrongMessage(
            "OpenTerminalCommand",
            "CloseTerminalCommand",
          ),
        },
      ],
    },
    {
      title: "a query handler restating the result type",
      file,
      source: `${head}@QueryHandler(GetHostInfoQuery)\nexport class GetHostInfoQueryHandler implements IQueryHandler<GetHostInfoQuery, string> {}\n`,
      problems: [{ says: says.explicitResult }],
    },
    {
      title: "a handler decorator naming no class",
      file,
      source: `${head}@QueryHandler(queries[0])\nexport class GetHostInfoQueryHandler implements IQueryHandler<GetHostInfoQuery> {}\n`,
      problems: [{ says: says.noMessage }],
    },
  ],
});
