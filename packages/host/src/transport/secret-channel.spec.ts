import {
  HOST_SECRET_ANSWER,
  type HostSecretRequest,
} from "@repo/host/host-protocol";
import { SecretChannel } from "@repo/host/transport/secret-channel";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("SecretChannel", () => {
  let sent: HostSecretRequest[];
  let unknown: number;
  let channel: SecretChannel;

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    unknown = 0;
    channel = new SecretChannel({
      send: (request) => {
        sent.push(request);
      },
      timeoutMs: 1000,
      onUnknownAnswer: () => {
        unknown += 1;
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function answer(index: number, text: string | null): void {
    channel.answer({
      type: HOST_SECRET_ANSWER,
      id: sent[index]?.id ?? "",
      text,
    });
  }

  it("asks the parent to encrypt and to decrypt, and answers what it says", async () => {
    const sealed = channel.encrypt("plain");
    const opened = channel.decrypt("c2VhbGVk");

    expect(sent.map(({ action, text }) => ({ action, text }))).toEqual([
      { action: "encrypt", text: "plain" },
      { action: "decrypt", text: "c2VhbGVk" },
    ]);
    answer(1, "plain");
    answer(0, "c2VhbGVk");

    await expect(sealed).resolves.toBe("c2VhbGVk");
    await expect(opened).resolves.toBe("plain");
  });

  it("gives each request its own id", () => {
    void channel.encrypt("a");
    void channel.encrypt("b");

    expect(new Set(sent.map(({ id }) => id)).size).toBe(2);
  });

  it("answers null when the parent says the keychain is unavailable", async () => {
    const sealed = channel.encrypt("plain");
    answer(0, null);

    await expect(sealed).resolves.toBeNull();
  });

  it("ignores an answer no request waits for, and reports it", async () => {
    const sealed = channel.encrypt("plain");
    channel.answer({ type: HOST_SECRET_ANSWER, id: "someone-else", text: "x" });
    answer(0, "sealed");
    answer(0, "again");

    await expect(sealed).resolves.toBe("sealed");
    expect(unknown).toBe(2);
  });

  it("answers null once its time is up", async () => {
    const sealed = channel.encrypt("plain");

    await vi.advanceTimersByTimeAsync(1000);

    await expect(sealed).resolves.toBeNull();
  });

  it("answers null to every waiting request, and to every later one, once the parent is lost", async () => {
    const sealed = channel.encrypt("plain");

    channel.parentLost();

    await expect(sealed).resolves.toBeNull();
    await expect(channel.decrypt("c2VhbGVk")).resolves.toBeNull();
    expect(sent).toHaveLength(1);
  });
});
