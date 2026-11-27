import { suite } from "../../kit/cases.js";
import { messageExtendsTypedBase as rule } from "./message-extends-typed-base.js";

const query =
  "/work/verdikt/packages/core/src/modules/system/queries/get-host-info/get-host-info.query.ts";
const command =
  "/work/verdikt/packages/core/src/modules/terminal/commands/open-terminal/open-terminal.command.ts";
const says = {
  notExtending: (name, base) =>
    new RegExp(`^\`${name}\` is a \\w+, so it extends \`${base}<Result>\``),
  missingResult: /extends `\w+` without its result type/,
  untypedResult: (result) => new RegExp(`declares \`\\w+<${result}>\``),
};

suite(rule, {
  accepts: [
    {
      title: "a query extending Query with its response dto",
      file: query,
      source: `import { Query } from "@nestjs/cqrs";\nimport type { GetHostInfoResponseDto } from "./get-host-info.response.dto";\nexport class GetHostInfoQuery extends Query<GetHostInfoResponseDto> {}\n`,
    },
    {
      title: "a command extending Command with a null result and props",
      file: command,
      source: `import { Command } from "@nestjs/cqrs";\nexport class OpenTerminalCommand extends Command<null> {\n  public constructor(public readonly props: { id: string }) {\n    super();\n  }\n}\n`,
    },
    {
      title: "a class in a file that is not a message",
      file: "/work/verdikt/packages/core/src/modules/system/system.service.ts",
      source: "export class SystemService {}\n",
    },
    {
      title: "a message spec",
      file: "/work/verdikt/packages/core/src/modules/system/queries/get-host-info/get-host-info.query.spec.ts",
      source: "class Fake {}\n",
    },
  ],
  rejects: [
    {
      title: "a query implementing IQuery",
      file: query,
      source: `import type { IQuery } from "@nestjs/cqrs";\nexport class GetHostInfoQuery implements IQuery {}\n`,
      problems: [{ says: says.notExtending("GetHostInfoQuery", "Query") }],
    },
    {
      title: "a command extending Query",
      file: command,
      source: `import { Query } from "@nestjs/cqrs";\nexport class OpenTerminalCommand extends Query<null> {}\n`,
      problems: [{ says: says.notExtending("OpenTerminalCommand", "Command") }],
    },
    {
      title: "a query extending a local class named Query",
      file: query,
      source: `class Query<T> { declare result: T; }\nexport class GetHostInfoQuery extends Query<string> {}\n`,
      problems: [
        { says: says.notExtending("Query", "Query"), line: 1 },
        { says: says.notExtending("GetHostInfoQuery", "Query"), line: 2 },
      ],
    },
    {
      title: "a query without its result type",
      file: query,
      source: `import { Query } from "@nestjs/cqrs";\nexport class GetHostInfoQuery extends Query {}\n`,
      problems: [{ says: says.missingResult }],
    },
    {
      title: "a query returning any",
      file: query,
      source: `import { Query } from "@nestjs/cqrs";\nexport class GetHostInfoQuery extends Query<any> {}\n`,
      problems: [{ says: says.untypedResult("any") }],
    },
    {
      title: "a command returning unknown",
      file: command,
      source: `import { Command } from "@nestjs/cqrs";\nexport class OpenTerminalCommand extends Command<unknown> {}\n`,
      problems: [{ says: says.untypedResult("unknown") }],
    },
  ],
});
