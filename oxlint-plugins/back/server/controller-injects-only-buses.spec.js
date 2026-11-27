import { suite } from "../../kit/cases.js";
import { controllerInjectsOnlyBuses as rule } from "./controller-injects-only-buses.js";
import { inServer } from "./server-sandbox.js";

const says = (name) =>
  new RegExp(`^A controller's constructor injects only .* but \`${name}\` is`);

const file = inServer("health/queries/get-health.controller.ts");
const common = 'import { Controller, Inject } from "@nestjs/common";\n';
const cqrs = 'import { CommandBus, QueryBus } from "@nestjs/cqrs";\n';

suite(rule, {
  accepts: [
    {
      title: "a controller injecting the query bus",
      file,
      source: `${common}${cqrs}@Controller()\nexport class GetHealthController {\n  public constructor(private readonly queryBus: QueryBus) {}\n}`,
    },
    {
      title: "both buses, aliased and through a namespace",
      file: inServer("runs/commands/start-run/start-run.controller.ts"),
      source:
        'import { Controller } from "@nestjs/common";\nimport { CommandBus as Commands } from "@nestjs/cqrs";\nimport * as cqrs from "@nestjs/cqrs";\n@Controller()\nexport class StartRunController {\n  public constructor(private readonly commands: Commands, private readonly queries: cqrs.QueryBus) {}\n}',
    },
    {
      title: "a controller without a constructor",
      file,
      source: `${common}@Controller()\nexport class GetHealthController {}`,
    },
    {
      title: "a class that is not a controller",
      file: inServer("http-logging/http-logger.middleware.ts"),
      source:
        'import { Injectable } from "@nestjs/common";\nimport { LoggingService } from "@repo/core/modules/logging/logging.service";\n@Injectable()\nexport class HttpLoggerMiddleware {\n  public constructor(private readonly logger: LoggingService) {}\n}',
    },
    {
      title: "a controller outside the server",
      file: "/work/verdikt/packages/core/src/modules/health/health.controller.ts",
      source: `${common}@Controller()\nexport class HealthController {\n  public constructor(private readonly service: HealthService) {}\n}`,
    },
  ],
  rejects: [
    {
      title: "a controller injecting a service",
      file,
      source: `${common}${cqrs}import { HealthService } from "@repo/core/modules/health/health.service";\n@Controller("x")\nexport class GetHealthController {\n  public constructor(private readonly queryBus: QueryBus, private readonly health: HealthService) {}\n}`,
      problems: [{ says: says("health"), line: 6 }],
    },
    {
      title: "a repository injected through a token",
      file,
      source: `${common}${cqrs}@Controller()\nexport class GetHealthController {\n  public constructor(@Inject(RUN_REPOSITORY) private readonly runs: QueryBus) {}\n}`,
      problems: [{ says: says("runs") }],
    },
    {
      title: "a QueryBus that is not the one of @nestjs/cqrs",
      file,
      source: `${common}import { QueryBus } from "~/buses";\n@Controller()\nexport class GetHealthController {\n  public constructor(queryBus: QueryBus) {}\n}`,
      problems: [{ says: says("queryBus") }],
    },
    {
      title: "an untyped parameter and a qualified foreign type",
      file,
      source: `${common}@Controller()\nexport class GetHealthController {\n  public constructor(bus, private readonly other: core.ModuleRef) {}\n}`,
      problems: [{ says: says("bus") }, { says: says("other") }],
    },
    {
      title: "an aliased Controller decorator in a nested folder",
      file: inServer("org/members/queries/list/list-members.controller.ts"),
      source:
        'import { Controller as Http } from "@nestjs/common";\nimport { ModuleRef } from "@nestjs/core";\n@Http()\nexport class ListMembersController {\n  public constructor(private readonly ref: ModuleRef) {}\n}',
      problems: [{ says: says("ref") }],
    },
  ],
});
