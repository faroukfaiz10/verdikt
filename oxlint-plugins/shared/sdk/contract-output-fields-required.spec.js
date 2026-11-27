import { suite } from "../../kit/cases.js";
import { contractOutputFieldsRequired as rule } from "./contract-output-fields-required.js";
import { inSdk } from "./sdk-sandbox.js";

const file = inSdk("system.contract.ts");
const head = `import { oc } from "@orpc/contract";\nimport { z } from "zod";\n`;
const says = {
  optional: (method) =>
    new RegExp(`^An output field is never \`\\.${method}\\(\\)\``),
  notStrict: /^An output object is `z\.strictObject\(\.\.\.\)`/,
  loosened: (method) =>
    new RegExp(`^\`\\.${method}\\(\\)\` lets an output object`),
};

suite(rule, {
  accepts: [
    {
      title: "a strict output with a nullable field",
      file,
      source: `${head}export const hostInfoSchema = z.strictObject({ version: z.string(), bootMs: z.number().nullable() });\nexport const systemContract = { info: oc.output(hostInfoSchema) };\n`,
    },
    {
      title: "a null output",
      file,
      source: `${head}export const doneSchema = z.null();\nexport const systemContract = { ping: oc.input(z.object({ id: z.string().optional() })).output(doneSchema) };\n`,
    },
    {
      title: "an optional field in an input schema",
      file,
      source: `${head}const renameInputSchema = z.object({ name: z.string().optional() });\nexport const systemContract = { rename: oc.input(renameInputSchema).output(z.null()) };\n`,
    },
    {
      title: "a loose object outside a contract file",
      file: inSdk("electron-bridge.ts"),
      source: `${head}export const probe = oc.output(z.object({ a: z.string().optional() }));\n`,
    },
  ],
  rejects: [
    {
      title: "an output object that is not strict",
      file,
      source: `${head}export const hostInfoSchema = z.object({ version: z.string() });\nexport const systemContract = { info: oc.output(hostInfoSchema) };\n`,
      problems: [{ says: says.notStrict, line: 3 }],
    },
    {
      title: "an optional output field",
      file,
      source: `${head}export const hostInfoSchema = z.strictObject({ bootMs: z.number().optional() });\nexport const systemContract = { info: oc.output(hostInfoSchema) };\n`,
      problems: [{ says: says.optional("optional") }],
    },
    {
      title: "a nullish field in an inline output",
      file,
      source: `${head}export const systemContract = { info: oc.output(z.strictObject({ bootMs: z.number().nullish() })) };\n`,
      problems: [{ says: says.optional("nullish") }],
    },
    {
      title: "an optional field reached through a shared schema",
      file,
      source: `${head}const sizeSchema = z.strictObject({ cols: z.optional(z.int()) });\nconst infoSchema = sizeSchema.extend({ id: z.string() });\nexport const systemContract = { info: oc.output(z.array(infoSchema)) };\n`,
      problems: [{ says: says.optional("optional"), line: 3 }],
    },
    {
      title: "a partial output",
      file,
      source: `${head}const infoSchema = z.strictObject({ id: z.string() });\nexport const systemContract = { info: oc.output(infoSchema.partial()) };\n`,
      problems: [{ says: says.optional("partial") }],
    },
    {
      title: "a loosened output",
      file,
      source: `${head}const infoSchema = z.strictObject({ id: z.string() }).passthrough();\nexport const systemContract = { info: oc.output(infoSchema) };\n`,
      problems: [{ says: says.loosened("passthrough") }],
    },
  ],
});
