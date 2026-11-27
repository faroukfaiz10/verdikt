import { suite } from "../../kit/cases.js";
import { controllerDeclaresOneExecuteRoute as rule } from "./controller-declares-one-execute-route.js";
import { inServer } from "./server-sandbox.js";

const noRoute = /^This controller declares no HTTP route/;
const secondRoute = /^This controller already declares an HTTP route/;
const notExecute = (name) =>
  new RegExp(`^The route method is named \`${name}\``);

const head = 'import { Controller, Get, Post } from "@nestjs/common";\n';
const query = inServer("health/queries/get-health.controller.ts");

suite(rule, {
  accepts: [
    {
      title: "a query controller with one execute route",
      file: query,
      source: `${head}@Controller()\nexport class GetHealthController {\n  @Get(routes.health)\n  public async execute(): Promise<void> {}\n}`,
    },
    {
      title: "a command controller nested deeper, through an aliased decorator",
      file: inServer("agents/commands/start-run/start-run.controller.ts"),
      source:
        'import { Controller, Post as HttpPost } from "@nestjs/common";\n@Controller()\nexport class StartRunController {\n  @HttpPost(routes.runs)\n  public execute(): void {}\n  private toCommand(): void {}\n}',
    },
    {
      title: "a namespace import of @nestjs/common",
      file: query,
      source:
        'import * as common from "@nestjs/common";\n@common.Controller()\nexport class GetHealthController {\n  @common.Sse(routes.events)\n  public execute(): void {}\n}',
    },
    {
      title: "a controller outside commands/ and queries/",
      file: inServer("health/health.controller.ts"),
      source: `${head}@Controller()\nexport class HealthController {\n  @Get() public a(): void {}\n  @Post() public b(): void {}\n}`,
    },
    {
      title: "a spec next to the controller",
      file: inServer("health/queries/get-health.controller.spec.ts"),
      source: 'import { describe } from "vitest";\ndescribe("x", () => {});',
    },
    {
      title: "a Get that does not come from @nestjs/common is not a route",
      file: inServer("health/queries/get-health.controller.ts"),
      source:
        'import { Controller, Get } from "@nestjs/common";\nimport { Get as Cached } from "~/cache";\n@Controller()\nexport class GetHealthController {\n  @Get() public execute(): void {}\n  @Cached() public helper(): void {}\n}',
    },
    {
      title: "a file outside the server",
      file: "/work/verdikt/packages/core/src/modules/health/queries/get-health/get-health.controller.ts",
      source: "export class GetHealthController {}",
    },
  ],
  rejects: [
    {
      title: "a controller with no route",
      file: query,
      source: `${head}@Controller()\nexport class GetHealthController {\n  public execute(): void {}\n}`,
      problems: [{ says: noRoute, line: 3 }],
    },
    {
      title: "a file under queries/ with no class at all",
      file: query,
      source: "export const nothing = 1;",
      problems: [{ says: noRoute, line: 1 }],
    },
    {
      title: "a second route",
      file: query,
      source: `${head}@Controller()\nexport class GetHealthController {\n  @Get(routes.health)\n  public execute(): void {}\n  @Post(routes.health)\n  public reset(): void {}\n}`,
      problems: [
        { says: notExecute("reset"), line: 7 },
        { says: secondRoute, line: 7 },
      ],
    },
    {
      title:
        "a route method with another name, decorator imported under an alias",
      file: inServer("runs/commands/start-run.controller.ts"),
      source:
        'import { Controller, Put as Replace } from "@nestjs/common";\n@Controller()\nexport class StartRunController {\n  @Replace(routes.runs)\n  public handle(): void {}\n}',
      problems: [{ says: notExecute("handle"), line: 5 }],
    },
    {
      title: "a route on a computed key",
      file: query,
      source: `${head}@Controller()\nexport class GetHealthController {\n  @Get(routes.health)\n  public [key](): void {}\n}`,
      problems: [{ says: notExecute("a computed key") }],
    },
  ],
});
