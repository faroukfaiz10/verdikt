import { suite } from "../../kit/cases.js";
import { clientWrapsAnOutsideDependency as rule } from "./client-wraps-an-outside-dependency.js";

const FOLDER = "packages/core/src/modules/billing/adapters/invoice";
const client = `/repo/${FOLDER}/invoice.client.ts`;
const SIBLING =
  "@repo/core/modules/billing/adapters/invoice/invoice-api.client";
const problems = [{ says: /^This file is named a client but wraps nothing/ }];

suite(rule, {
  accepts: [
    {
      title: "a value import of a node builtin",
      file: client,
      source: 'import { execFile } from "node:child_process";\nexecFile("ps");',
    },
    {
      title: "a value import of an outside package",
      file: client,
      source:
        'import { Redis } from "ioredis";\nexport const redis = new Redis();',
    },
    {
      title: "an outside value import beside a type-only specifier",
      file: client,
      source: 'import { Bigtable, type Table } from "@google-cloud/bigtable";',
    },
    {
      title: "a dynamic import of an outside package",
      file: client,
      source: 'export const load = async () => await import("koffi");',
    },
    {
      title: "a require of an outside package",
      file: client,
      source: 'const koffi = require("koffi");',
    },
    {
      title: "a call to the global fetch",
      file: client,
      source: 'export const get = () => fetch("https://example.com");',
    },
    {
      title: "a call to fetch through globalThis",
      file: client,
      source:
        'export const get = () => globalThis.fetch("https://example.com");',
    },
    {
      title: "a call to process.kill",
      file: client,
      source: 'export const stop = (pid) => process.kill(pid, "SIGTERM");',
    },
    {
      title: "a function of a sibling client it calls",
      file: client,
      source: `import { fetchJson } from "${SIBLING}";\nexport const get = () => fetchJson();`,
    },
    {
      title: "a function of a sibling client reached through its namespace",
      file: client,
      source: `import * as api from "${SIBLING}";\nexport const get = () => api.fetchJson();`,
    },
    {
      title: "a sibling client imported relatively and called",
      file: client,
      source:
        'import { fetchJson } from "./invoice-api.client";\nexport const get = () => fetchJson();',
    },
    {
      title: "a client outside the adapters folder",
      file: "/repo/packages/core/src/modules/billing/billing.client.ts",
      source: "export const nothing = 1;",
    },
    {
      title: "a client of another package",
      file: "/repo/packages/sdk/src/adapters/electron.client.ts",
      source: "export const nothing = 1;",
    },
    {
      title: "a spec of a client",
      file: `/repo/${FOLDER}/invoice.client.spec.ts`,
      source: "export const nothing = 1;",
    },
    {
      title: "an adapter that imports nothing outside",
      file: `/repo/${FOLDER}/invoice.adapter.ts`,
      source: "export const nothing = 1;",
    },
  ],
  rejects: [
    {
      title: "no import at all",
      file: client,
      source: "export const nothing = 1;",
      problems,
    },
    {
      title: "the framework alone",
      file: client,
      source:
        'import { Injectable } from "@nestjs/common";\n@Injectable()\nexport class InvoiceClient {}',
      problems,
    },
    {
      title: "workspace imports alone",
      file: client,
      source:
        'import { add } from "@repo/core/libs/math";\nexport const two = add(1, 1);',
      problems,
    },
    {
      title: "an outside package imported for its types",
      file: client,
      source: 'import type { Redis } from "ioredis";\nexport type R = Redis;',
      problems,
    },
    {
      title: "an inline type-only specifier",
      file: client,
      source: 'import { type Redis } from "ioredis";\nexport type R = Redis;',
      problems,
    },
    {
      title: "a side-effect import",
      file: client,
      source: 'import "reflect-metadata";',
      problems,
    },
    {
      title: "an import type expression",
      file: client,
      source: 'export type Koffi = typeof import("koffi");',
      problems,
    },
    {
      title: "a re-export of an outside package",
      file: client,
      source: 'export { Redis } from "ioredis";',
      problems,
    },
    {
      title: "a local fetch",
      file: client,
      source:
        'function fetch(url) { return url; }\nexport const get = () => fetch("a");',
      problems,
    },
    {
      title: "fetch imported from the workspace",
      file: client,
      source:
        'import { fetch } from "@repo/core/libs/http";\nexport const get = () => fetch("a");',
      problems,
    },
    {
      title: "a resolver that only constructs a sibling client",
      file: client,
      source: `import { Injectable } from "@nestjs/common";\nimport { InvoiceApiClient } from "${SIBLING}";\n@Injectable()\nexport class InvoiceClientResolver {\n  public get() {\n    return new InvoiceApiClient();\n  }\n}`,
      problems,
    },
    {
      title: "a sibling client imported for its types and never called",
      file: client,
      source: `import type { fetchJson } from "${SIBLING}";\nexport const get = () => fetchJson();`,
      problems,
    },
    {
      title: "a client of another folder",
      file: client,
      source:
        'import { fetchJson } from "@repo/core/modules/other/adapters/other/other.client";\nexport const get = () => fetchJson();',
      problems,
    },
    {
      title: "a sibling that is not a client",
      file: client,
      source: `import { parse } from "@repo/core/modules/billing/adapters/invoice/invoice.mapper";\nexport const get = () => parse();`,
      problems,
    },
  ],
});
