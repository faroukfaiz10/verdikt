import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

import { suite } from "../../kit/cases.js";
import { realAdapterHasAFake as rule } from "./real-adapter-has-a-fake.js";

const root = mkdtempSync(join(tmpdir(), "verdikt-hexagonal-"));
after(() => rmSync(root, { recursive: true, force: true }));

function folder(name, files) {
  const directory = join(
    root,
    "packages/core/src/modules/worktrees/adapters",
    name,
  );
  for (const [fileName, text] of Object.entries(files)) {
    const path = join(directory, fileName);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return (fileName) => join(directory, fileName);
}

const port = (name) =>
  `export const VCS_PORT = Symbol("VCS_PORT");\nexport interface ${name} {}`;

const faked = folder("vcs", {
  "vcs.port.ts": port("VcsPort"),
  "fake-vcs.adapter.ts": `import type { VcsPort } from "./vcs.port";\nexport class FakeVcsAdapter implements VcsPort {}`,
});

const inMemory = folder("store", {
  "store.port.ts": port("StorePort"),
  "in-memory-store.adapter.ts": `import type { StorePort } from "@repo/core/modules/worktrees/adapters/store/store.port";\nexport class InMemoryStoreAdapter\n  implements StorePort\n{}`,
});

const unfaked = folder("clock", {
  "clock.port.ts": port("ClockPort"),
});

const halfFaked = folder("runtime", {
  "runtime.port.ts": port("RuntimePort"),
  "link.port.ts": port("LinkPort"),
  "fake-runtime.adapter.ts": `import type { RuntimePort } from "./runtime.port";\nexport class FakeRuntimeAdapter implements RuntimePort {}`,
});

const says = {
  missing:
    /no `fake-\*\.adapter\.ts` or `in-memory-\*\.adapter\.ts`.*VERDIKT_HOST_ADAPTERS=fake/,
  onlyLink: /implements `LinkPort`\. /,
};

suite(rule, {
  accepts: [
    {
      title: "a real adapter whose port a fake of its folder implements",
      file: faked("git-vcs.adapter.ts"),
      source: `import type { VcsPort } from "@repo/core/modules/worktrees/adapters/vcs/vcs.port";
export class GitVcsAdapter implements VcsPort {}`,
    },
    {
      title: "a real adapter whose port an in-memory adapter implements",
      file: inMemory("file-store.adapter.ts"),
      source: `import type { StorePort as Store } from "./store.port";
export class FileStoreAdapter implements Store {}`,
    },
    {
      title: "the fake adapter itself is not judged",
      file: unfaked("fake-clock.adapter.ts"),
      source: `import type { ClockPort } from "./clock.port";
export class FakeClockAdapter implements ClockPort {}`,
    },
    {
      title: "an in-memory adapter is not judged",
      file: unfaked("in-memory-clock.adapter.ts"),
      source: `import type { ClockPort } from "./clock.port";
export class InMemoryClockAdapter implements ClockPort {}`,
    },
    {
      title: "a contract spec of the folder is not an adapter",
      file: unfaked("clock-contract.adapter.spec.ts"),
      source: `import type { ClockPort } from "./clock.port";
export class SpecClockAdapter implements ClockPort {}`,
    },
    {
      title:
        "an adapter that implements no port of its folder is left to another rule",
      file: unfaked("system-clock.adapter.ts"),
      source: `export class SystemClockAdapter {}`,
    },
    {
      title: "an abstract base adapter is not judged",
      file: unfaked("base-clock.adapter.ts"),
      source: `import type { ClockPort } from "./clock.port";
export abstract class BaseClockAdapter implements ClockPort {}`,
    },
  ],
  rejects: [
    {
      title: "a real adapter whose folder holds no fake",
      file: unfaked("system-clock.adapter.ts"),
      source: `import type { ClockPort } from "./clock.port";
export class SystemClockAdapter implements ClockPort {}`,
      problems: [{ says: says.missing, line: 2 }],
    },
    {
      title: "a real adapter of two ports whose fake implements only one",
      file: halfFaked("channel-runtime.adapter.ts"),
      source: `import type { LinkPort } from "./link.port";
import type { RuntimePort } from "./runtime.port";
export class ChannelRuntimeAdapter implements RuntimePort, LinkPort {}`,
      problems: [{ says: says.onlyLink }],
    },
  ],
});
