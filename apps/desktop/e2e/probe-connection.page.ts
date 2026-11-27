import {
  HOST_EXTRA_PORT_MESSAGE,
  HOST_EXTRA_PORT_REQUEST,
  HOST_PORT_MESSAGE,
  HOST_PORT_REQUEST,
} from "@repo/sdk/electron-bridge";
import {
  connectElectronHost,
  type ElectronHostConnection,
} from "@repo/sdk/electron-client";

type MessageListener = (event: MessageEvent) => void;

function typeOf(message: unknown): unknown {
  return Reflect.get(Object(message), "type");
}

function asProbeRequest(message: unknown): unknown {
  return typeOf(message) === HOST_PORT_REQUEST
    ? { type: HOST_EXTRA_PORT_REQUEST }
    : message;
}

export function connectProbe(
  onPort: (port: MessagePort) => void = () => {},
): ElectronHostConnection {
  const listeners = new Set<MessageListener>();
  const probeWindow = {
    addEventListener: (_type: string, listener: MessageListener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: MessageListener) => {
      listeners.delete(listener);
    },
    postMessage: (message: unknown) => {
      window.postMessage(asProbeRequest(message), "*");
    },
  } as unknown as Window;

  const forward = (data: unknown, ports: readonly MessagePort[]): void => {
    const forwarded = {
      data,
      ports,
      source: probeWindow,
    } as unknown as MessageEvent;
    for (const listener of listeners) {
      listener(forwarded);
    }
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window) {
      return;
    }
    const type = typeOf(event.data);
    if (type === HOST_PORT_MESSAGE) {
      return;
    }
    const port = event.ports[0];
    if (type === HOST_EXTRA_PORT_MESSAGE && port !== undefined) {
      onPort(port);
      forward({ type: HOST_PORT_MESSAGE }, [port]);
      return;
    }
    forward(event.data, event.ports);
  });

  return connectElectronHost(probeWindow);
}
