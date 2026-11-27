import { suite } from "../../kit/cases.js";
import { noReservedContractKey as rule } from "./no-reserved-contract-key.js";
import { inSdk } from "./sdk-sandbox.js";

const file = inSdk("system.contract.ts");
const says = (key) =>
  new RegExp(`^\`${key}\` is a key the oRPC client proxy keeps for itself`);

suite(rule, {
  accepts: [
    {
      title: "ordinary procedure names",
      file,
      source:
        "export const systemContract = { info: oc.output(s), restart: oc.output(s) };",
    },
    {
      title: "a reserved word as a field of a zod schema",
      file,
      source:
        "export const hostInfoSchema = z.object({ toString: z.string(), then: z.string() });",
    },
    {
      title: "hostContract with module keys",
      file: inSdk("index.ts"),
      source: "export const hostContract = { system: systemContract };",
    },
    {
      title: "another object of index.ts",
      file: inSdk("index.ts"),
      source: "export const labels = { toString: 1 };",
    },
    {
      title: "a reserved key outside the sdk contracts",
      file: inSdk("electron-client.ts"),
      source: "export const handlers = { then: oc.output(s) };",
    },
  ],
  rejects: [
    ...["then", "bind", "call", "apply", "valueOf", "toString", "toJSON"].map(
      (key) => ({
        title: `a procedure named ${key}`,
        file,
        source: `export const systemContract = { ${key}: oc.output(s) };`,
        problems: [{ says: says(key), line: 1, column: 33 }],
      }),
    ),
    {
      title: "a quoted reserved key in a nested group",
      file,
      source:
        'export const systemContract = { host: { "then": oc.output(s) } };',
      problems: [{ says: says("then") }],
    },
    {
      title: "a reserved key inside a router",
      file,
      source:
        "export const systemContract = oc.router({ call: oc.output(s) });",
      problems: [{ says: says("call") }],
    },
    {
      title: "a reserved key in hostContract",
      file: inSdk("index.ts"),
      source:
        "export const hostContract = { system: systemContract, toJSON: otherContract };",
      problems: [{ says: says("toJSON") }],
    },
  ],
});
