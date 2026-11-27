import { suite } from "../../kit/cases.js";
import { messagePropsAreRequired as rule } from "./message-props-are-required.js";

const file =
  "/work/verdikt/packages/core/src/modules/terminal/commands/open-terminal/open-terminal.command.ts";
const says = /^A message carries every field/;
const head = `import { Command } from "@nestjs/cqrs";\n`;

suite(rule, {
  accepts: [
    {
      title: "props whose absent field is null",
      file,
      source: `${head}export interface OpenTerminalProps { terminalId: string; cwd: string | null; }\nexport class OpenTerminalCommand extends Command<void> {\n  public constructor(public readonly props: OpenTerminalProps) { super(); }\n}\n`,
    },
    {
      title: "an optional field outside a message file",
      file: "/work/verdikt/packages/core/src/modules/terminal/terminal.service.ts",
      source: "export interface Options { cwd?: string }\n",
    },
  ],
  rejects: [
    {
      title: "an optional field in the props interface",
      file,
      source: `${head}export interface OpenTerminalProps { terminalId: string; cwd?: string; }\n`,
      problems: [{ says }],
    },
    {
      title: "an optional field in an inline props type",
      file,
      source: `${head}export class OpenTerminalCommand extends Command<void> {\n  public constructor(public readonly props: { cwd?: string }) { super(); }\n}\n`,
      problems: [{ says }],
    },
    {
      title: "optional props",
      file,
      source: `${head}export class OpenTerminalCommand extends Command<void> {\n  public constructor(public readonly props?: { cwd: string }) { super(); }\n}\n`,
      problems: [{ says }],
    },
    {
      title: "an optional class property",
      file,
      source: `${head}export class OpenTerminalCommand extends Command<void> {\n  public readonly cwd?: string;\n}\n`,
      problems: [{ says }],
    },
  ],
});
