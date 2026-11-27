export type Osc52Decision =
  | { kind: "write"; text: string }
  | {
      kind: "refuse";
      reason:
        | "malformed"
        | "query"
        | "too-large"
        | "invalid-base64"
        | "replaying";
    };

export type Osc52Context = {
  replaying: boolean;
};

const MAX_PAYLOAD_CHARS = 1024 * 1024;
const BASE64 =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const QUERY = "?";
const WRITE_TIMEOUT_MS = 2000;

type WriterState = { pending: string | null; flushing: boolean };

export function decideOsc52(
  data: string,
  context: Osc52Context,
): Osc52Decision {
  const separator = data.indexOf(";");
  if (separator === -1) {
    return { kind: "refuse", reason: "malformed" };
  }
  const payload = data.slice(separator + 1);
  if (payload === QUERY) {
    return { kind: "refuse", reason: "query" };
  }
  if (context.replaying) {
    return { kind: "refuse", reason: "replaying" };
  }
  if (payload.length > MAX_PAYLOAD_CHARS) {
    return { kind: "refuse", reason: "too-large" };
  }
  if (payload === "" || !BASE64.test(payload)) {
    return { kind: "refuse", reason: "invalid-base64" };
  }
  return { kind: "write", text: decodeBase64(payload) };
}

function decodeBase64(payload: string): string {
  const binary = atob(payload);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function settled(writing: Promise<void>): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  const timer = setTimeout(resolve, WRITE_TIMEOUT_MS);
  void writing
    .catch(() => undefined)
    .finally(() => {
      clearTimeout(timer);
      resolve();
    });
  return promise;
}

export function createClipboardWriter(
  write: (text: string) => Promise<void>,
): (text: string) => void {
  const state: WriterState = { pending: null, flushing: false };
  const flush = async (): Promise<void> => {
    while (state.pending !== null) {
      const text = state.pending;
      state.pending = null;
      try {
        await settled(write(text));
      } catch {
        continue;
      }
    }
    state.flushing = false;
  };
  return (text) => {
    state.pending = text;
    if (state.flushing) return;
    state.flushing = true;
    queueMicrotask(() => {
      void flush();
    });
  };
}
