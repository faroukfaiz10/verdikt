import { suite } from "../../kit/cases.js";
import { routesFileIsALiteralObject as rule } from "./routes-file-is-a-literal-object.js";
import { inServer } from "./server-sandbox.js";

const shape = /^`app\.routes\.ts` holds a single statement/;
const nestedShape = /^`orgs\.routes\.ts` holds a single statement/;
const entry = /^Each entry of `routes` is a plain key and a string literal/;
const file = inServer("app.routes.ts");

suite(rule, {
  accepts: [
    {
      title: "the routes object",
      file,
      source:
        'export const routes = {\n  health: "health",\n  "org-members": "org/members",\n} as const;',
    },
    {
      title: "an empty routes object",
      file,
      source: "export const routes = {} as const;",
    },
    {
      title: "a file of the server that is not a routes file",
      file: inServer("health/health.module.ts"),
      source: "export const routes = { health: `health` };",
    },
    {
      title: "a routes file outside the server",
      file: "/work/verdikt/packages/host/src/app.routes.ts",
      source: "export const paths = 1;",
    },
  ],
  rejects: [
    {
      title: "a routes file in a subfolder",
      file: inServer("orgs/orgs.routes.ts"),
      source: 'export const routes = { orgs: "orgs" };',
      problems: [{ says: nestedShape }],
    },
    {
      title: "no as const",
      file,
      source: 'export const routes = { health: "health" };',
      problems: [{ says: shape }],
    },
    {
      title: "a second export",
      file,
      source:
        'export const routes = { health: "health" } as const;\nexport const prefix = "api";',
      problems: [{ says: shape }],
    },
    {
      title: "another name, or a let",
      file,
      source: 'export let paths = { health: "health" } as const;',
      problems: [{ says: shape }],
    },
    {
      title: "computed, templated, nested, spread and shorthand entries",
      file,
      source:
        'export const routes = {\n  [key]: "a",\n  b: `b`,\n  c: { d: "d" },\n  ...more,\n  health,\n  e: "e",\n} as const;',
      problems: [
        { says: entry, line: 2 },
        { says: entry, line: 3 },
        { says: entry, line: 4 },
        { says: entry, line: 5 },
        { says: entry, line: 6 },
      ],
    },
  ],
});
