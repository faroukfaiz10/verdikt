import { suite } from "../../kit/cases.js";
import { requestDtoStaysAtTheHttpEdge as rule } from "./request-dto-stays-at-the-http-edge.js";

const says = (source) =>
  new RegExp(
    `^\`${source.replaceAll(".", "\\.").replaceAll("/", "\\/")}\` is a request DTO`,
  );

const server = (rest) => `/work/verdikt/apps/server/src/${rest}`;
const core = (rest) => `/work/verdikt/packages/core/src/modules/${rest}`;
const dto = "~/runs/commands/start-run/start-run.request.dto";
const coreDto =
  "@repo/core/modules/runs/commands/start-run/start-run.request.dto";

suite(rule, {
  accepts: [
    {
      title: "a controller reading its body shape",
      file: server("runs/commands/start-run/start-run.controller.ts"),
      source: `import { StartRunRequestDto } from "${dto}";`,
    },
    {
      title: "a request DTO nesting another one",
      file: core("runs/commands/start-run/start-run.request.dto.ts"),
      source: 'import { StepRequestDto } from "./step.request.dto";',
    },
    {
      title: "specs of every kind",
      file: server("runs/commands/start-run/start-run.controller.spec.ts"),
      source: `import { StartRunRequestDto } from "${coreDto}";`,
    },
    {
      title: "an e2e spec",
      file: "/work/verdikt/apps/server/test/app.e2e-spec.ts",
      source: `import type { StartRunRequestDto } from "${coreDto}";`,
    },
    {
      title: "a response DTO",
      file: core("runs/commands/start-run/start-run.command-handler.ts"),
      source:
        'import type { StartRunResponseDto } from "@repo/core/modules/runs/commands/start-run/start-run.response.dto";',
    },
  ],
  rejects: [
    {
      title: "a command handler in core importing the body shape",
      file: core("runs/commands/start-run/start-run.command-handler.ts"),
      source: `import type { StartRunRequestDto } from "${coreDto}";`,
      problems: [{ says: says(coreDto), line: 1 }],
    },
    {
      title: "a command, a re-export, a dynamic import and a type import",
      file: core("runs/commands/start-run/start-run.command.ts"),
      source:
        'import { A } from "./start-run.request.dto";\nexport { B } from "./start-run.request.dto.js";\nexport * from "../other/other.request.dto";\nconst c = await import("./start-run.request.dto");\ntype D = import("./start-run.request.dto").D;',
      problems: [
        { says: says("./start-run.request.dto"), line: 1 },
        { says: says("./start-run.request.dto.js"), line: 2 },
        { says: says("../other/other.request.dto"), line: 3 },
        { says: says("./start-run.request.dto"), line: 4 },
        { says: says("./start-run.request.dto"), line: 5 },
      ],
    },
    {
      title: "a server module",
      file: server("runs/runs.module.ts"),
      source: `import { StartRunRequestDto } from "${dto}";`,
      problems: [{ says: says(dto) }],
    },
    {
      title: "a response DTO reaching for the request one",
      file: core("runs/commands/start-run/start-run.response.dto.ts"),
      source: 'import type { A } from "./start-run.request.dto";',
      problems: [{ says: says("./start-run.request.dto") }],
    },
  ],
});
