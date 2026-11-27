import { DOCUMENT_FRAME_SCHEME } from "@repo/sdk/electron-bridge";

const STRICT_DIRECTIVES: Record<string, string[]> = {
  "default-src": ["'none'"],
  "script-src": ["'self'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'"],
  "worker-src": ["'self'", "blob:"],
  "manifest-src": ["'self'"],
  "media-src": ["'self'", "blob:"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
  "frame-ancestors": ["'none'"],
  "frame-src": [`${DOCUMENT_FRAME_SCHEME}:`],
  "object-src": ["'none'"],
};

const DOCUMENT_FRAME_DIRECTIVES: Record<string, string[]> = {
  "default-src": ["'none'"],
  "script-src": ["'unsafe-inline'"],
  "style-src": ["'unsafe-inline'"],
  "img-src": ["data:"],
  "font-src": ["data:"],
  "media-src": ["data:"],
  "connect-src": ["'none'"],
  "frame-src": ["'none'"],
  "object-src": ["'none'"],
  "worker-src": ["'none'"],
  "form-action": ["'none'"],
  "base-uri": ["'none'"],
};

const WASM_WORKER_SCRIPT = /^\/assets\/[\w-][\w.-]*\.wasm-worker-[\w-]+\.js$/;

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

const STRICT = serialize(STRICT_DIRECTIVES);
const WASM_WORKER = serialize({
  ...STRICT_DIRECTIVES,
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
});

export function documentFrameContentSecurityPolicy(): string {
  return serialize(DOCUMENT_FRAME_DIRECTIVES);
}

export function strictContentSecurityPolicy(): string {
  return STRICT;
}

export function wasmWorkerContentSecurityPolicy(): string {
  return WASM_WORKER;
}

export function contentSecurityPolicyFor(pathname: string): string {
  return WASM_WORKER_SCRIPT.test(pathname) ? WASM_WORKER : STRICT;
}

export function devServerContentSecurityPolicy(origin: string): string {
  const url = new URL(origin);
  const socket = `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`;
  return serialize({
    ...STRICT_DIRECTIVES,
    "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
    "connect-src": ["'self'", socket],
  });
}
