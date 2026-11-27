import { suite } from "../../kit/cases.js";
import { inDesktop, inMain, inPreload } from "./desktop-sandbox.js";
import { importsStayInBounds as rule } from "./imports-stay-in-bounds.js";

const escape = (text) => text.replaceAll(/[./*]/g, (match) => `\\${match}`);
const remote = (source) =>
  new RegExp(`^\`${escape(source)}\` lets a renderer call`);
const serverSide = (source) =>
  new RegExp(`^The desktop never imports \`${escape(source)}\``);
const host =
  /^From `@repo\/host` the desktop imports only `@repo\/host\/host-protocol` and `@repo\/host\/pty-process-protocol`/;
const sdk =
  /^From `@repo\/sdk` the desktop imports only `@repo\/sdk\/electron-bridge`/;
const crossSide = (from, to) =>
  new RegExp(`^\`src/${from}\` imports .* from \`src/${to}\``);
const preload = (source) =>
  new RegExp(
    `^The preload imports only \`electron\`.*\`${escape(source)}\` does not belong here`,
  );

suite(rule, {
  accepts: [
    {
      title:
        "main on Electron, Node, the host protocol, the bridge and its own files",
      file: inMain("main.ts"),
      source: `import { join } from "node:path";\nimport { app } from "electron";\nimport { HOST_ENV } from "@repo/host/host-protocol";\nimport { PTY_PROCESS_READY } from "@repo/host/pty-process-protocol";\nimport { HOST_PORT_REQUEST } from "@repo/sdk/electron-bridge";\nimport { createLogger } from "./logger.js";\nimport { resolveAppFile } from "../main/app-file.js";`,
    },
    {
      title: "main on the logger and the redaction of @repo/logging",
      file: inMain("logger.ts"),
      source: `import { createPinoLogger } from "@repo/logging/logger";\nimport { redactText } from "@repo/logging/redact";`,
    },
    {
      title: "the preload on Electron and the bridge",
      file: inPreload("preload.ts"),
      source: `import { contextBridge, ipcRenderer } from "electron";\nimport { DESKTOP_GLOBAL, type DesktopBridge } from "@repo/sdk/electron-bridge";\nimport { relay } from "./relay.js";`,
    },
    {
      title: "a preload spec on its test runner",
      file: inPreload("preload.spec.ts"),
      source: `import { describe, it, vi } from "vitest";\nimport "./preload.js";`,
    },
    {
      title: "a file outside the desktop",
      file: "/work/verdikt/packages/host/src/main.ts",
      source: `import { CoreConfigModule } from "@repo/core/modules/config/config.module";`,
    },
  ],
  rejects: [
    {
      title: "the remote module, statically and dynamically",
      file: inMain("main.ts"),
      source: `import remote from "@electron/remote/main";\nconst legacy = await import("electron/remote");`,
      problems: [
        { says: remote("@electron/remote/main"), line: 1 },
        { says: remote("electron/remote"), line: 2 },
      ],
    },
    {
      title:
        "core and the database, types and dynamic imports included, even in a spec",
      file: inMain("host-supervisor.spec.ts"),
      source: `import { CoreConfigModule } from "@repo/core/modules/config/config.module";\nimport type { Database } from "@repo/db";\nexport * from "@repo/db/sqlite/sqlite.migrations";\nconst core = await import("@repo/core");\ntype Row = import("@repo/db/tables").Row;`,
      problems: [
        {
          says: serverSide("@repo/core/modules/config/config.module"),
          line: 1,
        },
        { says: serverSide("@repo/db"), line: 2 },
        { says: serverSide("@repo/db/sqlite/sqlite.migrations"), line: 3 },
        { says: serverSide("@repo/core"), line: 4 },
        { says: serverSide("@repo/db/tables"), line: 5 },
      ],
    },
    {
      title: "the host and the SDK beyond their desktop entry points",
      file: inMain("main.ts"),
      source: `import { HostModule } from "@repo/host/host.module";\nimport bundle from "@repo/host/bundle";\nimport { hostContract } from "@repo/sdk";\nimport { createClient } from "@repo/sdk/electron-client";`,
      problems: [
        { says: host, line: 1 },
        { says: host, line: 2 },
        { says: sdk, line: 3 },
        { says: sdk, line: 4 },
      ],
    },
    {
      title: "main and preload importing each other",
      file: inMain("main-window.ts"),
      source: `import { bridge } from "../preload/preload.js";`,
      problems: [{ says: crossSide("main", "preload") }],
    },
    {
      title: "the preload importing main",
      file: inPreload("preload.ts"),
      source: `import type { Logger } from "../main/logger.js";`,
      problems: [{ says: crossSide("preload", "main") }],
    },
    {
      title: "the preload on Node, the host protocol and another package",
      file: inPreload("preload.ts"),
      source: `import { readFile } from "node:fs/promises";\nimport { HOST_ENV } from "@repo/host/host-protocol";\nimport { z } from "zod";\nimport { stage } from "../../scripts/stage.js";`,
      problems: [
        { says: preload("node:fs/promises"), line: 1 },
        { says: preload("@repo/host/host-protocol"), line: 2 },
        { says: preload("zod"), line: 3 },
        { says: preload("../../scripts/stage.js"), line: 4 },
      ],
    },
    {
      title: "@repo/logging in the preload",
      file: inPreload("preload.ts"),
      source: `import { redactText } from "@repo/logging/redact";`,
      problems: [{ says: preload("@repo/logging/redact") }],
    },
    {
      title: "core's logging, even from main",
      file: inMain("logger.ts"),
      source: `import { PinoLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/pino-logger.adapter";`,
      problems: [
        {
          says: serverSide(
            "@repo/core/modules/logging/adapters/logger/pino-logger.adapter",
          ),
        },
      ],
    },
    {
      title: "a file at the root of src",
      file: inDesktop("env.ts"),
      source: `import { x } from "@repo/core/libs/redaction/redact";`,
      problems: [{ says: serverSide("@repo/core/libs/redaction/redact") }],
    },
  ],
});
