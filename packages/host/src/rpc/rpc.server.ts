import {
  onMessagePortClose,
  postMessagePortMessage,
  type SupportedMessagePort,
} from "@orpc/client/message-port";
import { onError, ORPCError } from "@orpc/server";
import { StandardRPCHandler } from "@orpc/server/standard";
import { createServerPeerHandleRequestFn } from "@orpc/server/standard-peer";
import { type EncodedMessage, ServerPeer } from "@orpc/standard-server-peer";
import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import type { HostContext, HostRouter } from "@repo/host/rpc/host.router";
import { isTerminalPortFrame } from "@repo/sdk/electron-bridge";
import { isExceptionCode } from "@repo/sdk/exception-codes";

export type ServerPort = SupportedMessagePort & {
  start(): void;
  close(): void;
};

export type TerminalPortListener = (
  terminalId: string,
  port: ServerPort,
) => void;

type RawListener = (data: unknown, ports: readonly unknown[]) => void;

type EventListening = {
  addEventListener(type: "message", listener: (event: unknown) => void): void;
};

type EmitterListening = {
  on(event: "message", listener: (event: unknown) => void): void;
};

function listensByEvent(port: object): port is EventListening {
  return typeof Reflect.get(port, "addEventListener") === "function";
}

function listensByEmitter(port: object): port is EmitterListening {
  return typeof Reflect.get(port, "on") === "function";
}

function isEncodedMessage(value: unknown): value is EncodedMessage {
  return (
    typeof value === "string" ||
    value instanceof Uint8Array ||
    value instanceof ArrayBuffer
  );
}

function isServerPort(value: unknown): value is ServerPort {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "postMessage") === "function" &&
    typeof Reflect.get(value, "start") === "function" &&
    typeof Reflect.get(value, "close") === "function"
  );
}

function readEvent(event: unknown): { data: unknown; ports: unknown[] } {
  if (typeof event !== "object" || event === null) {
    return { data: null, ports: [] };
  }
  const ports: unknown = Reflect.get(event, "ports");
  return {
    data: Reflect.get(event, "data"),
    ports: Array.isArray(ports) ? ports : [],
  };
}

function onRawMessage(port: ServerPort, listener: RawListener): void {
  const deliver = (event: unknown): void => {
    const { data, ports } = readEvent(event);
    listener(data, ports);
  };
  const target: object = port;
  if (listensByEvent(target)) {
    target.addEventListener("message", deliver);
  } else if (listensByEmitter(target)) {
    target.on("message", deliver);
  } else {
    throw new TypeError("the rpc port can be listened to by no known means");
  }
}

function originalOf(error: unknown): unknown {
  return error instanceof ORPCError && error.cause instanceof ExceptionBase
    ? error.cause
    : error;
}

async function exposeExceptionCode<T>(options: {
  next: () => Promise<T>;
}): Promise<T> {
  try {
    return await options.next();
  } catch (error) {
    if (error instanceof ExceptionBase && isExceptionCode(error.code)) {
      throw new ORPCError(error.code, { cause: error });
    }
    throw error;
  }
}

export class HostRpcServer {
  private readonly handler: StandardRPCHandler<HostContext>;
  private terminalPorts: TerminalPortListener | null = null;

  public constructor(
    router: HostRouter,
    private readonly onFailure: (error: unknown) => void,
  ) {
    this.handler = new StandardRPCHandler(router, {
      interceptors: [
        onError((error) => {
          onFailure(originalOf(error));
        }),
      ],
      clientInterceptors: [exposeExceptionCode],
    });
  }

  public acceptTerminalPorts(listener: TerminalPortListener): void {
    this.terminalPorts = listener;
  }

  public connect(port: ServerPort, context: HostContext): void {
    const peer = new ServerPeer((message) => {
      postMessagePortMessage(port, message);
    });
    const handleRequest = createServerPeerHandleRequestFn(this.handler, {
      context,
    });
    onRawMessage(port, (data, ports) => {
      if (isTerminalPortFrame(data)) {
        this.receiveTerminalPort(data.terminalId, ports);
        return;
      }
      if (!isEncodedMessage(data)) {
        this.onFailure(new TypeError("an rpc frame is not text or bytes"));
        return;
      }
      peer.message(data, handleRequest).catch(this.onFailure);
    });
    onMessagePortClose(port, () => {
      peer.close();
    });
    port.start();
  }

  private receiveTerminalPort(
    terminalId: string,
    ports: readonly unknown[],
  ): void {
    const [port] = ports;
    if (!isServerPort(port) || this.terminalPorts === null) {
      this.onFailure(new Error("a terminal port frame came without a port"));
      if (isServerPort(port)) {
        port.close();
      }
      return;
    }
    this.terminalPorts(terminalId, port);
  }
}
