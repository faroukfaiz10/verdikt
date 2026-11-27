import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createClipboardWriter,
  decideOsc52,
} from "~/features/terminal/lib/osc52";

const LIVE = { replaying: false };
const HELLO = "aGVsbG8=";
const ONE_MEGABYTE = 1024 * 1024;

it("writes the decoded text the program sends", () => {
  expect(decideOsc52(`c;${HELLO}`, LIVE)).toEqual({
    kind: "write",
    text: "hello",
  });
});

it("decodes UTF-8 and accepts an empty selection target", () => {
  expect(decideOsc52(";w6l0w6k=", LIVE)).toEqual({
    kind: "write",
    text: "été",
  });
});

it("never answers a read of the clipboard", () => {
  expect(decideOsc52("c;?", LIVE)).toEqual({
    kind: "refuse",
    reason: "query",
  });
});

it("refuses a payload over 1 MB of base64", () => {
  const payload = "A".repeat(ONE_MEGABYTE + 4);

  expect(decideOsc52(`c;${payload}`, LIVE)).toEqual({
    kind: "refuse",
    reason: "too-large",
  });
});

it.each([
  ["characters outside base64", "c;aGVs*G8="],
  ["a length that is not a multiple of 4", "c;aGVsbG8"],
  ["padding in the middle", "c;aG=sbG8="],
  ["an empty payload", "c;"],
])("refuses %s", (_case, data) => {
  expect(decideOsc52(data, LIVE)).toEqual({
    kind: "refuse",
    reason: "invalid-base64",
  });
});

it("refuses a sequence with no selection separator as malformed", () => {
  expect(decideOsc52(HELLO, LIVE)).toEqual({
    kind: "refuse",
    reason: "malformed",
  });
});

it("refuses a write replayed from a snapshot", () => {
  expect(decideOsc52(`c;${HELLO}`, { ...LIVE, replaying: true })).toEqual({
    kind: "refuse",
    reason: "replaying",
  });
});

function heldWrites() {
  const calls: { text: string; done: PromiseWithResolvers<void> }[] = [];
  const write = vi.fn((text: string) => {
    const done = Promise.withResolvers<void>();
    calls.push({ text, done });
    return done.promise;
  });
  return { calls, write };
}

describe("createClipboardWriter", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes only the last text of a burst", async () => {
    const write = vi.fn(async () => undefined);
    const copy = createClipboardWriter(write);

    copy("a");
    copy("b");
    copy("c");
    expect(write).not.toHaveBeenCalled();
    await Promise.resolve();

    expect(write.mock.calls).toEqual([["c"]]);
  });

  it("writes one text at a time, and then the last that came during a write", async () => {
    const { calls, write } = heldWrites();
    const copy = createClipboardWriter(write);

    copy("first");
    await Promise.resolve();
    copy("second");
    copy("third");
    await Promise.resolve();
    expect(calls.map((call) => call.text)).toEqual(["first"]);

    calls[0]?.done.resolve();
    await vi.waitFor(() => {
      expect(calls.map((call) => call.text)).toEqual(["first", "third"]);
    });
    calls[1]?.done.resolve();
    copy("fourth");
    await vi.waitFor(() => {
      expect(calls.map((call) => call.text)).toEqual([
        "first",
        "third",
        "fourth",
      ]);
    });
  });

  it("goes on after a write the clipboard refuses", async () => {
    const write = vi.fn(async (text: string) => {
      if (text === "refused") throw new Error("not focused");
    });
    const copy = createClipboardWriter(write);

    copy("refused");
    await Promise.resolve();
    copy("kept");

    await vi.waitFor(() => {
      expect(write.mock.calls).toEqual([["refused"], ["kept"]]);
    });
  });

  it("goes on after a write that throws before it starts", async () => {
    const write = vi.fn((text: string) => {
      if (text === "thrown") throw new Error("no clipboard");
      return Promise.resolve();
    });
    const copy = createClipboardWriter(write);

    copy("thrown");
    await Promise.resolve();
    copy("kept");

    await vi.waitFor(() => {
      expect(write.mock.calls).toEqual([["thrown"], ["kept"]]);
    });
  });

  it("gives up a write that does not answer in 2 seconds, and writes the next", async () => {
    vi.useFakeTimers();
    const { calls, write } = heldWrites();
    const copy = createClipboardWriter(write);

    copy("stuck");
    await vi.advanceTimersByTimeAsync(0);
    copy("next");
    await vi.advanceTimersByTimeAsync(1999);
    expect(calls.map((call) => call.text)).toEqual(["stuck"]);

    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((call) => call.text)).toEqual(["stuck", "next"]);
  });
});
