import { suite } from "../../kit/cases.js";
import { procedureDeclaresRouteAndOutput as rule } from "./procedure-declares-route-and-output.js";

const file = "/work/verdikt/packages/server-contract/src/members.contract.ts";
const missingOutput = /declares no `\.output\(schema\)`/;
const missingRoute = /declares no `\.route\(\{ method, path \}\)`/;
const pathParameter = /A route path takes no parameter/;
const routeIncomplete =
  /takes an object literal naming both `method` and `path`/;

suite(rule, {
  accepts: [
    {
      title: "a procedure with a route and an output",
      file,
      source:
        "export const membersContract = { list: serverProcedure.meta({ access: 'member' }).route({ method: 'GET', path: '/members' }).output(listSchema) };",
    },
    {
      title: "a nested tree of complete procedures",
      file,
      source:
        "export const membersContract = { admin: { remove: serverProcedure.route({ method: 'POST', path: '/members/remove' }).input(idSchema).output(doneSchema) } };",
    },
    {
      title: "a schema, which is no procedure",
      file,
      source:
        "export const listSchema = z.object({ members: z.array(z.string()) });",
    },
    {
      title: "an incomplete procedure outside a contract file",
      file: "/work/verdikt/packages/server-contract/src/access.ts",
      source: "export const serverProcedure = oc.$meta({ access: null });",
    },
  ],
  rejects: [
    {
      title: "a path with an OpenAPI parameter",
      file,
      source:
        "export const membersContract = { get: serverProcedure.route({ method: 'GET', path: '/members/{id}' }).output(memberSchema) };",
      problems: [{ says: pathParameter }],
    },
    {
      title: "a template path with a colon parameter",
      file,
      source:
        "export const membersContract = { get: serverProcedure.route({ method: 'GET', path: `/members/:id` }).output(memberSchema) };",
      problems: [{ says: pathParameter }],
    },
    {
      title: "a procedure without a route",
      file,
      source:
        "export const membersContract = { list: serverProcedure.output(listSchema) };",
      problems: [{ says: missingRoute }],
    },
    {
      title: "a procedure without an output",
      file,
      source:
        "export const membersContract = { list: serverProcedure.route({ method: 'GET', path: '/members' }) };",
      problems: [{ says: missingOutput }],
    },
    {
      title: "a route without a path",
      file,
      source:
        "export const membersContract = { list: accessProcedure.route({ method: 'GET' }).output(listSchema) };",
      problems: [{ says: routeIncomplete }],
    },
    {
      title: "a route given as a variable",
      file,
      source:
        "export const membersContract = { list: oc.route(listRoute).output(listSchema) };",
      problems: [{ says: routeIncomplete }],
    },
    {
      title: "a bare builder",
      file,
      source: "export const membersContract = { list: serverProcedure };",
      problems: [{ says: missingRoute }, { says: missingOutput }],
    },
  ],
});
