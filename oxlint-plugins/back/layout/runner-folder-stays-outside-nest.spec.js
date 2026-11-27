import { suite } from "../../kit/cases.js";
import { plantModules } from "./module-sandbox.js";
import { runnerFolderStaysOutsideNest as rule } from "./runner-folder-stays-outside-nest.js";

const { inCore, inApp } = plantModules({
  modules: ["process"],
  files: { "process/watchdog/watchdog.runner.ts": "" },
});
const says = (source) =>
  new RegExp(
    `^\`process/watchdog/\` runs in a process of its own.*\`${source}\``,
  );

suite(rule, {
  accepts: [
    {
      title: "a runner reading node and a client of its module",
      file: inCore("process/watchdog/watchdog.runner.ts"),
      source:
        'import type { Readable } from "node:stream";\nimport { PsProcessTableClient } from "@repo/core/modules/process/adapters/process/ps-process-table.client";\n',
    },
    {
      title: "the module file, which runs in Nest",
      file: inCore("process/process.module.ts"),
      source: 'import { Module } from "@nestjs/common";',
    },
    {
      title: "a service of the module, outside the runner folder",
      file: inCore("process/services/process-scan/process-scan.service.ts"),
      source: 'import koffi from "koffi";',
    },
    {
      title: "a folder that holds no runner",
      file: inCore("process/adapters/process/sysctl-process-table.client.ts"),
      source: 'import koffi from "koffi";',
    },
    {
      title: "an app module",
      file: inApp("process/watchdog/watchdog.runner.ts"),
      source: 'import { Injectable } from "@nestjs/common";',
    },
  ],
  rejects: [
    {
      title: "Nest in the runner",
      file: inCore("process/watchdog/watchdog.runner.ts"),
      source: 'import { Injectable } from "@nestjs/common";',
      problems: [{ says: says("@nestjs/common") }],
    },
    {
      title: "the cqrs package in a runner spec",
      file: inCore("process/watchdog/watchdog.runner.spec.ts"),
      source: 'import { CommandBus } from "@nestjs/cqrs";',
      problems: [{ says: says("@nestjs/cqrs") }],
    },
    {
      title: "koffi loaded lazily",
      file: inCore("process/watchdog/watchdog.runner.ts"),
      source: 'const ffi = await import("koffi");',
      problems: [{ says: says("koffi") }],
    },
  ],
});
