import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { CONVERSATION_STORE_LIMITS } from "@repo/core/modules/session/adapters/conversation-store/conversation-store.constants";
import type { ConversationPlace } from "@repo/core/modules/session/adapters/conversation-store/conversation-store.port";
import { FileConversationStoreAdapter } from "@repo/core/modules/session/adapters/conversation-store/file-conversation-store.adapter";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SESSION = "0190a3c2-7b1e-7c00-9000-000000000001";
const OTHER_SESSION = "0190a3c2-7b1e-7c00-9000-000000000002";
const CONVERSATION = "4b1f6c1e-2c4d-4e5f-8a9b-0c1d2e3f4a5b";
const OTHER_CONVERSATION = "9d2c1b0a-1111-4222-8333-444455556666";
const AT = new Date("2026-11-16T10:00:00.000Z");
const LATER = new Date("2026-11-16T10:05:00.000Z");

async function write(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

describe("FileConversationStoreAdapter", () => {
  let folder: string;
  let root: string;
  let store: FileConversationStoreAdapter;
  let place: ConversationPlace;

  beforeEach(async () => {
    folder = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-conversation-file-")),
    );
    root = join(folder, "conversations");
    await mkdir(root);
    store = new FileConversationStoreAdapter({ root });
    place = {
      conversationId: CONVERSATION,
      file: join(folder, "projects", "-work", `${CONVERSATION}.jsonl`),
    };
    await write(place.file, '{"type":"user"}\n');
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it("keeps a compressed copy under the session's folder, beside a manifest that names it and the instant it was given", async () => {
    await store.keep(SESSION, { place: place, at: AT });

    const manifest: unknown = JSON.parse(
      await readFile(join(root, SESSION, "manifest.json"), "utf8"),
    );
    expect(manifest).toEqual({
      version: 1,
      conversationId: CONVERSATION,
      file: place.file,
      copy: expect.stringMatching(/^[\w-]+$/u),
      copiedAt: "2026-11-16T10:00:00.000Z",
      source: { size: 16, mtimeMs: expect.any(Number) },
      bytes: expect.any(Number),
    });
    expect(
      await readdir(join(root, SESSION, (manifest as { copy: string }).copy)),
    ).toEqual(["conversation.jsonl.gz"]);
  });

  it("reads an unreadable manifest as no copy, and writes a sound one at the next copy", async () => {
    await write(join(root, SESSION, "manifest.json"), "{ not json");
    await rm(place.file);

    await expect(store.putBack(SESSION, place)).resolves.toBe("no-copy");
    await write(place.file, '{"type":"user"}\n');
    await expect(store.keep(SESSION, { place: place, at: AT })).resolves.toBe(
      "kept",
    );
    await rm(place.file);
    await expect(store.putBack(SESSION, place)).resolves.toBe("put-back");
  });

  it("clears what an interrupted copy left behind, and the copy it replaced", async () => {
    await store.keep(SESSION, { place: place, at: AT });
    await write(
      join(root, SESSION, "left-behind", "conversation.jsonl.gz"),
      "",
    );
    await write(place.file, '{"type":"user"}\n{"type":"assistant"}\n');

    await store.keep(SESSION, { place: place, at: AT });

    const names = await readdir(join(root, SESSION));
    expect(names).toHaveLength(2);
    expect(names).toContain("manifest.json");
    expect(names).not.toContain("left-behind");
  });

  it("puts a conversation back readable by the user alone", async () => {
    await write(
      join(dirname(place.file), CONVERSATION, "tool-results", "a.txt"),
      "a",
    );
    await store.keep(SESSION, { place: place, at: AT });
    await rm(dirname(place.file), { recursive: true });

    await store.putBack(SESSION, place);

    expect((await stat(place.file)).mode & 0o777).toBe(0o600);
    expect(
      (
        await stat(
          join(dirname(place.file), CONVERSATION, "tool-results", "a.txt"),
        )
      ).mode & 0o777,
    ).toBe(0o600);
    expect(await readdir(dirname(place.file))).toEqual([
      CONVERSATION,
      `${CONVERSATION}.jsonl`,
    ]);
  });

  it("never lets go of a copy while it is being put back", async () => {
    const bounded = new FileConversationStoreAdapter({
      root,
      limits: { ...CONVERSATION_STORE_LIMITS, storeBytes: 1 },
    });
    const toolResults = join(dirname(place.file), CONVERSATION, "tool-results");
    const results = Array.from({ length: 200 }, (_, index) =>
      join(toolResults, `call-${String(index)}.txt`),
    );
    for (const result of results) {
      await write(result, "a tool result");
    }
    await bounded.keep(OTHER_SESSION, { place: place, at: AT });
    await rm(dirname(place.file), { recursive: true });
    const other: ConversationPlace = {
      conversationId: OTHER_CONVERSATION,
      file: join(folder, "projects", "-other", `${OTHER_CONVERSATION}.jsonl`),
    };
    await write(other.file, '{"type":"user"}\n');

    const back = bounded.putBack(OTHER_SESSION, place);
    await bounded.keep(SESSION, { place: other, at: LATER });

    await expect(back).resolves.toBe("put-back");
    for (const result of results) {
      await expect(readFile(result, "utf8")).resolves.toBe("a tool result");
    }
  });

  it("gives the real path of a folder, and none for a folder that is not there", async () => {
    await mkdir(join(folder, "real"));
    await symlink(join(folder, "real"), join(folder, "linked"));

    await expect(store.realPath(join(folder, "linked"))).resolves.toBe(
      join(folder, "real"),
    );
    await expect(store.realPath(join(folder, "missing"))).resolves.toBeNull();
  });
});
