import { EventEmitter } from "node:events";
import { MessageChannel } from "node:worker_threads";

import {
  isMessagePortEnd,
  onPortMessage,
} from "@repo/core/libs/process/message-port";
import { describe, expect, it, vi } from "vitest";

describe("onPortMessage", () => {
  it("hands the data and the ports of a message on a port that emits", async () => {
    const { port1, port2 } = new MessageChannel();
    const carried = new MessageChannel();
    const received = Promise.withResolvers<[unknown, unknown[]]>();
    onPortMessage(port2, (data, ports) => received.resolve([data, ports]));

    port1.postMessage("hello", [carried.port1]);

    const [data, ports] = await received.promise;
    expect(data).toBe("hello");
    expect(ports).toHaveLength(1);
    expect(isMessagePortEnd(ports[0])).toBe(true);
    for (const port of [port1, port2, carried.port2, ...ports]) {
      if (isMessagePortEnd(port)) port.close();
    }
  });

  it("listens through addEventListener when the port has it", () => {
    const target = new EventTarget();
    const listener = vi.fn();
    onPortMessage(target, listener);

    target.dispatchEvent(
      Object.assign(new Event("message"), { data: "text", ports: "none" }),
    );

    expect(listener).toHaveBeenCalledExactlyOnceWith("text", []);
  });

  it("reads an event that is no object as no data and no port", () => {
    const emitter = new EventEmitter();
    const listener = vi.fn();
    onPortMessage(emitter, listener);

    emitter.emit("message", "bare");

    expect(listener).toHaveBeenCalledExactlyOnceWith(null, []);
  });

  it("refuses a port it cannot listen to", () => {
    expect(() => onPortMessage({ postMessage: () => null }, vi.fn())).toThrow(
      new TypeError("the port can be listened to by no known means"),
    );
  });
});

describe("isMessagePortEnd", () => {
  const complete = {
    on: () => null,
    postMessage: () => null,
    start: () => null,
    close: () => null,
  };

  it("accepts what can be listened to, posted to, started and closed", () => {
    expect(isMessagePortEnd(complete)).toBe(true);
  });

  it.each(["on", "postMessage", "start", "close"])(
    "refuses a port without %s",
    (method) => {
      expect(isMessagePortEnd({ ...complete, [method]: null })).toBe(false);
    },
  );

  it("refuses what is no object", () => {
    expect(isMessagePortEnd(null)).toBe(false);
    expect(isMessagePortEnd("port")).toBe(false);
  });
});
