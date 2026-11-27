import {
  HOST_PICK_FOLDER,
  type PickFolderMessage,
} from "@repo/host/host-protocol";
import { FolderPickChannel } from "@repo/host/transport/folder-pick-channel";
import { beforeEach, describe, expect, it } from "vitest";

describe("FolderPickChannel", () => {
  let sent: PickFolderMessage[];
  let channel: FolderPickChannel;

  beforeEach(() => {
    sent = [];
    let next = 0;
    channel = new FolderPickChannel({
      send: (message) => {
        sent.push(message);
      },
      newRequestId: () => {
        next += 1;
        return `request-${String(next)}`;
      },
    });
  });

  it("asks the parent for a folder, and gives the path it answers", async () => {
    const picked = channel.pick();

    expect(sent).toEqual([{ type: HOST_PICK_FOLDER, requestId: "request-1" }]);
    channel.answer("request-1", "/code/platform");
    await expect(picked).resolves.toBe("/code/platform");
  });

  it("gives null when the user cancels", async () => {
    const picked = channel.pick();

    channel.answer("request-1", null);

    await expect(picked).resolves.toBeNull();
  });

  it("matches each answer to its request, and ignores one it never asked or already had", async () => {
    const first = channel.pick();
    const second = channel.pick();

    channel.answer("request-2", "/code/b");
    channel.answer("request-9", "/code/stranger");
    channel.answer("request-1", "/code/a");
    channel.answer("request-1", "/code/again");

    await expect(first).resolves.toBe("/code/a");
    await expect(second).resolves.toBe("/code/b");
  });

  it("answers null to every pick still waiting when the parent is lost, and to every later one", async () => {
    const waiting = channel.pick();

    channel.parentLost();

    await expect(waiting).resolves.toBeNull();
    await expect(channel.pick()).resolves.toBeNull();
    expect(sent).toHaveLength(1);
  });

  it("mints a request id of its own when it is given none", () => {
    const own = new FolderPickChannel({
      send: (message) => {
        sent.push(message);
      },
    });

    void own.pick();

    expect(sent[0]?.requestId).toMatch(/^[0-9a-f-]{36}$/u);
  });
});
