import { suite } from "../../kit/cases.js";
import { inHost } from "./host-sandbox.js";
import { routerHandlerMapsResponse as rule } from "./router-handler-maps-response.js";

const file = inHost("rpc/host.router.ts");
const head = `import { implement } from "@orpc/server";\nimport { toGetHostInfoQuery, toHostInfo } from "@repo/host/rpc/mappers/system.mapper";\nimport { toOpenTerminalCommand, toTerminalDone } from "@repo/host/rpc/mappers/terminal.mapper";\nimport { hostContract } from "@repo/sdk";\n`;
const router = (handlers, implementation = "implement(hostContract)") =>
  `${head}const os = ${implementation}.$context();\nexport const hostRouter = os.router({\n${handlers}\n});\n`;
const says = {
  notMapped: (namespace) =>
    new RegExp(
      `^Return the core result through the mapper of \`${namespace}\``,
    ),
  wrongMapper: (name, namespace) =>
    new RegExp(
      `^\`${name}\` is not imported from \`@repo/host/rpc/mappers/${namespace}\\.mapper\``,
    ),
  outputValidation: /Never set `disableOutputValidation`/,
};

suite(rule, {
  accepts: [
    {
      title: "each procedure mapped by its module's mapper",
      file,
      source: router(
        "  system: { info: os.system.info.handler(async ({ context }) => toHostInfo(await context.queryBus.execute(toGetHostInfoQuery()))) },\n  terminal: { open: os.terminal.open.handler(async ({ context, input }) => toTerminalDone(await context.commandBus.execute(toOpenTerminalCommand(input)))) },",
      ),
    },
    {
      title: "a two-word module mapped by its kebab-case mapper file",
      file,
      source: `import { implement } from "@orpc/server";\nimport { toReleaseNote, toGetReleaseNoteQuery } from "@repo/host/rpc/mappers/release-note.mapper";\nimport { hostContract } from "@repo/sdk";\nconst os = implement(hostContract).$context();\nexport const hostRouter = os.router({\n  releaseNote: { get: os.releaseNote.get.handler(async ({ context, input }) => toReleaseNote(await context.queryBus.execute(toGetReleaseNoteQuery(input)))) },\n});\n`,
    },
    {
      title: "a stream procedure, which has no single response to map",
      file,
      source: router(
        "  terminal: { watchStatus: os.terminal.watchStatus.handler(({ context }) => context.terminals.watchStatus()) },",
      ),
    },
    {
      title: "output validation kept in a spec",
      file: inHost("rpc/rpc.server.spec.ts"),
      source: "implement(contract, { disableOutputValidation: true });\n",
    },
    {
      title: "a router outside the host",
      file: "/work/verdikt/packages/sdk/src/electron-client.spec.ts",
      source: "os.system.info.handler(() => hostInfo());\n",
    },
  ],
  rejects: [
    {
      title: "a handler returning the bus result unmapped",
      file,
      source: router(
        "  system: { info: os.system.info.handler(({ context }) => context.queryBus.execute(toGetHostInfoQuery())) },",
      ),
      problems: [{ says: says.notMapped("system") }],
    },
    {
      title: "a handler returning a literal",
      file,
      source: router("  system: { info: os.system.info.handler(() => null) },"),
      problems: [{ says: says.notMapped("system") }],
    },
    {
      title: "a mapper of another module",
      file,
      source: router(
        "  system: { info: os.system.info.handler(async ({ context }) => toTerminalDone(await context.queryBus.execute(toGetHostInfoQuery()))) },",
      ),
      problems: [{ says: says.wrongMapper("toTerminalDone", "system") }],
    },
    {
      title: "an input mapper of another module",
      file,
      source: router(
        "  system: { info: os.system.info.handler(async ({ context, input }) => toHostInfo(await context.queryBus.execute(toOpenTerminalCommand(input)))) },",
      ),
      problems: [{ says: says.wrongMapper("toOpenTerminalCommand", "system") }],
    },
    {
      title: "a mapper defined in the router",
      file,
      source: `const toInfo = (info) => info;\n${router(
        "  system: { info: os.system.info.handler(async ({ context }) => toInfo(await context.queryBus.execute(toGetHostInfoQuery()))) },",
      )}`,
      problems: [{ says: says.wrongMapper("toInfo", "system") }],
    },
    {
      title: "output validation turned off on the implementer",
      file,
      source: router(
        "",
        "implement(hostContract, { disableOutputValidation: true })",
      ),
      problems: [{ says: says.outputValidation }],
    },
    {
      title: "output validation turned off in the rpc server",
      file: inHost("rpc/rpc.server.ts"),
      source: "os.$config({ disableOutputValidation: true });\n",
      problems: [{ says: says.outputValidation }],
    },
  ],
});
