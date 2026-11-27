import type { IncomingMessage } from "node:http";
import type { Socket } from "node:net";

import { describe, expect, it } from "vitest";

import { ClientAddress } from "~/access/client-address";

function request(fields: {
  ip?: string;
  remoteAddress?: string;
}): IncomingMessage {
  return {
    ip: fields.ip,
    socket: { remoteAddress: fields.remoteAddress } as Socket,
  } as unknown as IncomingMessage;
}

describe("ClientAddress", () => {
  it("reads the address Express computed from the trusted proxies", () => {
    expect(
      ClientAddress.of(
        request({ ip: "203.0.113.7", remoteAddress: "10.0.0.2" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("falls back to the socket when Express computed none", () => {
    expect(
      ClientAddress.of(request({ ip: "", remoteAddress: "10.0.0.2" })),
    ).toBe("10.0.0.2");
    expect(ClientAddress.of(request({ remoteAddress: "::1" }))).toBe("::1");
  });

  it("refuses to make up an address, so no two clients share a rate limit", () => {
    expect(() => ClientAddress.of(request({ ip: "" }))).toThrow(
      "the address of the client is unknown",
    );
  });
});
