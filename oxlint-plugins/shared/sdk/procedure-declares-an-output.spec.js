import { suite } from "../../kit/cases.js";
import { procedureDeclaresAnOutput as rule } from "./procedure-declares-an-output.js";
import { inSdk } from "./sdk-sandbox.js";

const file = inSdk("system.contract.ts");
const says = /declares no `\.output\(schema\)`/;

suite(rule, {
  accepts: [
    {
      title: "a procedure with an output",
      file,
      source:
        "export const systemContract = { info: oc.output(hostInfoSchema) };",
    },
    {
      title: "a procedure with an input and an output",
      file,
      source:
        "export const systemContract = { rename: oc.input(nameSchema).output(hostInfoSchema) };",
    },
    {
      title: "a router of procedures with outputs",
      file,
      source:
        "export const systemContract = oc.router({ info: oc.output(hostInfoSchema) });",
    },
    {
      title: "a zod schema, which is no procedure",
      file,
      source: "export const hostInfoSchema = z.object({ input: z.string() });",
    },
    {
      title: "a procedure without output outside a contract file",
      file: inSdk("electron-client.ts"),
      source: "export const probe = { info: oc.input(nameSchema) };",
    },
  ],
  rejects: [
    {
      title: "a procedure with only an input",
      file,
      source: "export const systemContract = { rename: oc.input(nameSchema) };",
      problems: [{ says, line: 1, column: 41 }],
    },
    {
      title: "a bare oc builder",
      file,
      source: "export const systemContract = { info: oc };",
      problems: [{ says }],
    },
    {
      title: "a procedure declared on its own",
      file,
      source: "export const infoProcedure = oc.errors({ NOT_FOUND: {} });",
      problems: [{ says }],
    },
    {
      title: "a nested procedure without output",
      file,
      source:
        "export const systemContract = { host: { info: oc.output(hostInfoSchema), ping: oc.input(nameSchema) } };",
      problems: [{ says }],
    },
    {
      title: "a procedure without output inside a router",
      file,
      source:
        "export const systemContract = oc.router({ ping: oc.input(nameSchema) });",
      problems: [{ says }],
    },
  ],
});
