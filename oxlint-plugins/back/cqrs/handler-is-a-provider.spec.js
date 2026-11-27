import { suite } from "../../kit/cases.js";
import { plantCore } from "./cqrs-sandbox.js";
import { handlerIsAProvider as rule } from "./handler-is-a-provider.js";

const specifier =
  "@repo/core/modules/terminal/commands/open-terminal/open-terminal.command-handler";
const handlerImport = `import { OpenTerminalCommandHandler } from "${specifier}";\n`;
const moduleWith = (imports, providers) =>
  `${imports}import { Module } from "@nestjs/common";\n@Module({\n  providers: [\n    { provide: TIMINGS, useValue: [1, 2] },\n    TerminalService,\n${providers}  ],\n  exports: [TerminalService, OpenTerminalCommandHandler],\n})\nexport class CoreTerminalModule {}\n`;
const at = plantCore({
  "modules/terminal/terminal.module.ts": moduleWith(
    handlerImport,
    "    OpenTerminalCommandHandler,\n",
  ),
  "modules/lost/lost.module.ts": moduleWith("", ""),
  "modules/listed/listed.module.ts": moduleWith(
    handlerImport.replace("modules/terminal/", "modules/listed/"),
    "",
  ),
});
const handler = `import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";\n@CommandHandler(OpenTerminalCommand)\nexport class OpenTerminalCommandHandler implements ICommandHandler<OpenTerminalCommand> {}\n`;
const says = {
  notImported:
    /^`\w+\.module\.ts` does not import `OpenTerminalCommandHandler`/,
  notProvided:
    /imports `OpenTerminalCommandHandler` but does not list it in `providers`/,
};

suite(rule, {
  accepts: [
    {
      title: "a handler its module imports and provides",
      file: at(
        "modules/terminal/commands/open-terminal/open-terminal.command-handler.ts",
      ),
      source: handler,
    },
    {
      title: "a class without a handler decorator",
      file: at(
        "modules/lost/commands/open-terminal/open-terminal.command-handler.ts",
      ),
      source: "export class OpenTerminalCommandHandler {}\n",
    },
    {
      title: "a handler outside a core module",
      file: "/work/verdikt/apps/server/src/health/queries/get-health.query-handler.ts",
      source: handler,
    },
  ],
  rejects: [
    {
      title: "a handler its module does not import",
      file: at(
        "modules/lost/commands/open-terminal/open-terminal.command-handler.ts",
      ),
      source: handler,
      problems: [{ says: says.notImported, line: 3 }],
    },
    {
      title: "a handler its module imports and only exports",
      file: at(
        "modules/listed/commands/open-terminal/open-terminal.command-handler.ts",
      ),
      source: handler,
      problems: [{ says: says.notProvided }],
    },
  ],
});
