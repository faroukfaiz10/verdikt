import { suite } from "../../kit/cases.js";
import { contractHoldsOnlyDeclarations as rule } from "./contract-holds-only-declarations.js";
import { inSdk } from "./sdk-sandbox.js";

const file = inSdk("system.contract.ts");
const imports =
  'import { oc } from "@orpc/contract";\nimport { z } from "zod";\n';
const says = {
  notADeclaration: /holds only `export const` zod schemas or oRPC contracts/,
  notConst: /Declare contract values with `export const`/,
  notExported: /Export `(\w+)` or inline it/,
  notASchemaOrContract: /is neither a zod schema/,
  notAnInferredType: /must be written `z\.infer<typeof hostInfoSchema>`/,
};

suite(rule, {
  accepts: [
    {
      title: "the system contract",
      file,
      source: `${imports}export const hostInfoSchema = z.object({\n  version: z.string(),\n  pid: z.number().int(),\n  startedAt: z.iso.datetime(),\n  kind: z.enum(["desktop", "server"]),\n  retries: z.number().min(-1).default(3),\n  label: z.string().regex(/^[a-z]+$/).optional(),\n  note: z.string().default(\`none\`),\n});\nexport const systemContract = {\n  info: oc.output(hostInfoSchema),\n  rename: oc.input(z.object({ name: z.string() })).output(hostInfoSchema),\n};\nexport type HostInfo = z.infer<typeof hostInfoSchema>;\n`,
    },
    {
      title: "a schema built from another schema of the file",
      file,
      source: `${imports}export const hostInfoSchema = z.object({ pid: z.number() });\nexport const hostListSchema = z.array(hostInfoSchema);\nexport const hostPatchSchema = hostInfoSchema.partial();\n`,
    },
    {
      title: "a nested contract object reusing a declared procedure",
      file,
      source: `${imports}export const infoProcedure = oc.output(z.string());\nexport const systemContract = { info: infoProcedure, host: { ping: oc.output(z.null()) } };\n`,
    },
    {
      title: "a contract built with oc.router",
      file,
      source: `${imports}export const systemContract = oc.router({ info: oc.output(z.string()) });\n`,
    },
    {
      title: "a schema imported from another contract",
      file,
      source: `import { z } from "zod";\nimport { hostInfoSchema } from "./host.contract.js";\nexport const hostsSchema = z.array(hostInfoSchema);\n`,
    },
    {
      title: "a file that is not a contract",
      file: inSdk("electron-client.ts"),
      source: "export function connect(): void {}\nlet current = 0;\n",
    },
  ],
  rejects: [
    {
      title: "an exported function",
      file,
      source: `${imports}export function buildInfo(): string {\n  return "";\n}\n`,
      problems: [{ says: says.notADeclaration, line: 3, column: 1 }],
    },
    {
      title: "an exported class",
      file,
      source: "export class HostInfo {}\n",
      problems: [{ says: says.notADeclaration }],
    },
    {
      title: "a side effect at the top of the file",
      file,
      source: `${imports}z.config({ jitless: true });\n`,
      problems: [{ says: says.notADeclaration }],
    },
    {
      title: "a re-export list",
      file,
      source: 'export { hostInfoSchema } from "./host.contract.js";\n',
      problems: [{ says: says.notADeclaration }],
    },
    {
      title: "an exported let",
      file,
      source: `${imports}export let hostInfoSchema = z.string();\n`,
      problems: [{ says: says.notConst }],
    },
    {
      title: "a private helper schema",
      file,
      source: `${imports}const idSchema = z.string();\nexport const hostInfoSchema = z.object({ id: idSchema });\n`,
      problems: [
        { says: /Export `idSchema` or inline it/, line: 3, column: 7 },
      ],
    },
    {
      title: "a computed constant",
      file,
      source: `${imports}export const startedAt = Date.now();\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a schema refined with a function",
      file,
      source: `${imports}export const nameSchema = z.string().refine((name) => name.length > 0);\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a schema whose default is computed",
      file,
      source: `${imports}export const startedAtSchema = z.number().default(Date.now());\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a contract object holding a zod schema",
      file,
      source: `${imports}export const systemContract = { info: z.string() };\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a contract object with a computed key",
      file,
      source: `${imports}const key = "info";\nexport const systemContract = { [key]: oc.output(z.string()) };\n`,
      problems: [
        { says: says.notExported },
        { says: says.notASchemaOrContract },
      ],
    },
    {
      title: "a contract object spreading another",
      file,
      source: `${imports}export const baseContract = { info: oc.output(z.string()) };\nexport const systemContract = { ...baseContract };\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a destructured export",
      file,
      source: `${imports}export const { shape } = z.object({ pid: z.number() });\n`,
      problems: [{ says: says.notASchemaOrContract }],
    },
    {
      title: "a hand-written type",
      file,
      source: `${imports}export type HostInfo = { pid: number };\n`,
      problems: [{ says: says.notAnInferredType }],
    },
    {
      title: "a type inferred with z.input",
      file,
      source: `${imports}export const hostInfoSchema = z.string();\nexport type HostInfo = z.input<typeof hostInfoSchema>;\n`,
      problems: [{ says: says.notAnInferredType }],
    },
    {
      title: "an interface",
      file,
      source: "export interface HostInfo { pid: number }\n",
      problems: [{ says: says.notADeclaration }],
    },
  ],
});
