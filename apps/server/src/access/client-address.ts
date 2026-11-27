import type { IncomingMessage } from "node:http";

export class ClientAddress {
  public static of(request: IncomingMessage): string {
    const ip: unknown = Reflect.get(request, "ip");
    if (typeof ip === "string" && ip !== "") {
      return ip;
    }
    const socketAddress = request.socket.remoteAddress ?? "";
    if (socketAddress === "") {
      throw new Error("the address of the client is unknown");
    }
    return socketAddress;
  }
}
