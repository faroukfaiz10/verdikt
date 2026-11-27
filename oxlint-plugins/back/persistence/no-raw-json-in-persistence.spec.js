import { suite } from "../../kit/cases.js";
import { noRawJsonInPersistence as rule } from "./no-raw-json-in-persistence.js";

const module = "/repo/packages/core/src/modules/note";
const repository = `${module}/database/note.repository.ts`;
const mapper = `${module}/note.mapper.ts`;
const says = /versionedJson/;

suite(rule, {
  accepts: [
    {
      title: "A repository reads a column through the helper",
      file: repository,
      source: "const note = settings.parse(row.settings);",
    },
    {
      title: "The process registry writes a file, not a column",
      file: "/repo/packages/core/src/modules/process/adapters/process-registry/file-process-registry.adapter.ts",
      source: "writeFileSync(path, JSON.stringify(records));",
    },
    {
      title: "The watchdog reads a message, not a column",
      file: "/repo/packages/core/src/modules/process/adapters/watchdog/node-watchdog.adapter.ts",
      source: "const message = JSON.parse(line);",
    },
    {
      title: "A repository spec builds its own raw row",
      file: `${module}/database/note.repository.spec.ts`,
      source: 'const row = { settings: JSON.stringify({ v: 1, value: "x" }) };',
    },
    {
      title: "A mapper of an outside API under adapters reads its response",
      file: `${module}/adapters/note-api/note-api.mapper.ts`,
      source: "const body = JSON.parse(text);",
    },
    {
      title: "Another JSON method is left alone",
      file: repository,
      source: "const tag = JSON[Symbol.toStringTag];",
    },
  ],
  rejects: [
    {
      title: "A repository writes a column with JSON.stringify",
      file: repository,
      source: "const row = { settings: JSON.stringify(settings) };",
      problems: [{ says }],
    },
    {
      title: "A repository reads a column with JSON.parse",
      file: repository,
      source: "const settings = JSON.parse(row.settings);",
      problems: [{ says }],
    },
    {
      title: "An in-memory repository is held to the same rule",
      file: `${module}/database/note.in-memory.repository.ts`,
      source: "const settings = JSON.parse(row.settings);",
      problems: [{ says }],
    },
    {
      title: "A mapper reads a column with JSON.parse",
      file: mapper,
      source: "const settings = JSON.parse(row.settings);",
      problems: [{ says }],
    },
    {
      title: "A mapper passes JSON.parse as a callback",
      file: mapper,
      source: "const settings = rows.map(JSON.parse);",
      problems: [{ says }],
    },
    {
      title: "A repository reaches the method through a computed name",
      file: repository,
      source: 'const settings = JSON["parse"](row.settings);',
      problems: [{ says }],
    },
    {
      title: "A repository takes the method off JSON",
      file: repository,
      source: "const { parse } = JSON;",
      problems: [{ says }],
    },
  ],
});
