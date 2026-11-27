import { suite } from "../../kit/cases.js";
import { schemaStaysDescribable as rule } from "./schema-stays-describable.js";

const file = "/work/verdikt/packages/server-contract/src/members.contract.ts";

suite(rule, {
  accepts: [
    {
      title: "a plain object with constraints zod describes",
      file,
      source:
        "export const s = z.object({ name: z.string().min(1).max(80), role: z.enum(['owner']) });",
    },
    {
      title: "a strict object in a spec of the package",
      file: "/work/verdikt/packages/server-contract/src/members.spec.ts",
      source: "export const s = z.strictObject({ name: z.string() });",
    },
    {
      title: "a strict object outside the server contract",
      file: "/work/verdikt/packages/sdk/src/system.contract.ts",
      source: "export const s = z.strictObject({ name: z.string() });",
    },
    {
      title: "a field named after a refused factory",
      file,
      source: "export const s = z.object({ any: z.string() });",
    },
  ],
  rejects: [
    {
      title: "a strict object",
      file,
      source: "export const s = z.strictObject({ name: z.string() });",
      problems: [{ says: /`z\.strictObject\(\)` makes a server/ }],
    },
    {
      title: "a strict call",
      file,
      source: "export const s = z.object({ name: z.string() }).strict();",
      problems: [{ says: /`\.strict\(\)` makes a server/ }],
    },
    {
      title: "an any and a custom",
      file,
      source: "export const s = z.object({ a: z.any(), b: z.custom() });",
      problems: [
        { says: /`z\.any\(\)` describes nothing/ },
        { says: /`z\.custom\(\)` runs code/ },
      ],
    },
    {
      title: "a transform",
      file,
      source: "export const s = z.string().transform((v) => v.trim());",
      problems: [{ says: /`\.transform\(\)` changes the value/ }],
    },
    {
      title: "a refine and a superRefine",
      file,
      source:
        "export const s = z.string().refine((v) => v !== '').superRefine(() => undefined);",
      problems: [
        { says: /`\.superRefine\(\)` adds a rule/ },
        { says: /`\.refine\(\)` adds a rule/ },
      ],
    },
    {
      title: "a strict object in a file beside the contracts",
      file: "/work/verdikt/packages/server-contract/src/errors.ts",
      source: "export const s = z.strictObject({});",
      problems: 1,
    },
  ],
});
