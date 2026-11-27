import { suite } from "../../kit/cases.js";
import { routePathsComeFromRoutes as rule } from "./route-paths-come-from-routes.js";
import { inServer } from "./server-sandbox.js";

const says = (name) => new RegExp(`^\`@${name}\` receives an inline path`);

const file = inServer("health/queries/get-health.controller.ts");
const head =
  'import { Controller, Get, Post } from "@nestjs/common";\nimport { routes } from "~/app.routes";\n';
const wrap = (decorators) =>
  `${head}${decorators.controller}\nexport class X {\n  ${decorators.route}\n  public execute(): void {}\n}`;

suite(rule, {
  accepts: [
    {
      title: "paths read from routes",
      file,
      source: wrap({
        controller: "@Controller(routes.health)",
        route: "@Get(routes.health)",
      }),
    },
    {
      title: "no argument at all",
      file,
      source: wrap({ controller: "@Controller()", route: "@Get()" }),
    },
    {
      title: "an aliased routes import, a bracket key and an array",
      file,
      source:
        'import { Controller, Get } from "@nestjs/common";\nimport { routes as paths } from "~/app.routes";\n@Controller(paths["health"])\nexport class X {\n  @Get([paths.health, paths.ready])\n  public execute(): void {}\n}',
    },
    {
      title: "a namespace import of app.routes and an options object",
      file,
      source:
        'import { Controller, Get } from "@nestjs/common";\nimport * as app from "~/app.routes";\n@Controller({ path: app.routes.health, version: "1" })\nexport class X {\n  @Get(app.routes.health)\n  public execute(): void {}\n}',
    },
    {
      title: "a decorator that is not from @nestjs/common",
      file,
      source:
        'import { Get } from "~/cache";\nexport class X {\n  @Get("key")\n  public execute(): void {}\n}',
    },
    {
      title: "a spec building a throwaway controller",
      file: inServer("http-logging/http-logger.middleware.spec.ts"),
      source: `${head}@Controller("probe")\nexport class Probe {\n  @Get("ping")\n  public execute(): void {}\n}`,
    },
    {
      title: "a file outside the server",
      file: "/work/verdikt/packages/core/src/modules/health/health.controller.ts",
      source: `${head}@Controller("health")\nexport class X {}`,
    },
  ],
  rejects: [
    {
      title: "string literals",
      file,
      source: wrap({
        controller: '@Controller("health")',
        route: '@Get("ready")',
      }),
      problems: [
        { says: says("Controller"), line: 3 },
        { says: says("Get"), line: 5 },
      ],
    },
    {
      title: "a template literal and a variable",
      file,
      source: wrap({ controller: "@Controller(`v1`)", route: "@Post(path)" }),
      problems: [{ says: says("Controller") }, { says: says("Post") }],
    },
    {
      title: "an object routes that is not imported from app.routes",
      file,
      source:
        'import { Controller, Get } from "@nestjs/common";\nconst routes = { health: "health" };\n@Controller()\nexport class X {\n  @Get(routes.health)\n  public execute(): void {}\n}',
      problems: [{ says: says("Get") }],
    },
    {
      title: "a computed key, a nested key and an array mixing a literal",
      file,
      source: `${head}@Controller(routes[key])\nexport class X {\n  @Get([routes.health, "ready"])\n  public execute(): void {}\n  @Post(routes.health.nested)\n  public other(): void {}\n}`,
      problems: [
        { says: says("Controller") },
        { says: says("Get") },
        { says: says("Post") },
      ],
    },
    {
      title: "an options object with an inline path, through an aliased import",
      file,
      source:
        'import { Controller as Http, Sse } from "@nestjs/common";\n@Http({ path: "events" })\nexport class X {\n  @Sse(String("stream"))\n  public execute(): void {}\n}',
      problems: [{ says: says("Controller") }, { says: says("Sse") }],
    },
  ],
});
