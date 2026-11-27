import type { MermaidConfig } from "mermaid";

import {
  type Failure,
  failure,
  failureOf,
  type FailureReason,
  type FaultDetail,
} from "~/features/reader/lib/mermaid/diagram-failure";
import { loadsUrl } from "~/features/reader/lib/mermaid/loads-url";
import { sanitizeSvg } from "~/features/reader/lib/mermaid/sanitize-svg";
import type { ColorScheme } from "~/hooks/use-color-scheme";

export type Drawing = {
  status: "drawn";
  svg: string;
  id: string;
  width: number;
  height: number;
};

export type { Failure, FailureReason, FaultDetail };

export type DiagramResult = Drawing | Failure;

export type DiagramRequest = { source: string; scheme: ColorScheme };

export type MermaidModule = {
  initialize(config: MermaidConfig): void;
  parse(text: string): Promise<unknown>;
  render(
    id: string,
    text: string,
    container: Element,
  ): Promise<{ svg: string }>;
};

export type DiagramPorts = {
  version: string;
  load(): Promise<MermaidModule>;
  config(scheme: ColorScheme): MermaidConfig | null;
  host(): HTMLElement;
  settled(): Promise<unknown>;
};

export type DiagramEngine = {
  known(request: DiagramRequest): DiagramResult | null;
  draw(
    request: DiagramRequest,
    signal: AbortSignal,
  ): Promise<DiagramResult | null>;
};

type Drawer = {
  ports: DiagramPorts;
  module(): Promise<MermaidModule>;
  initialized: ColorScheme | null;
  drawn: number;
};

type Turn = DiagramRequest & { signal: AbortSignal };

type Readiness = "ready" | "given-up" | Failure;

const REMEMBERED = 64;
const SOURCE_LIMIT = 50_000;

function refusalOf(source: string): Failure | null {
  if (source.length > SOURCE_LIMIT) return failure("too-large");
  const line = loadsUrl(source);
  return line === null ? null : failure("loads-url", line);
}

async function rendered(
  drawer: Drawer,
  { module, id, source }: { module: MermaidModule; id: string; source: string },
): Promise<string | null> {
  const host = drawer.ports.host();
  try {
    const { svg } = await module.render(id, source, host);
    return svg;
  } catch {
    return null;
  } finally {
    host.replaceChildren();
    host.ownerDocument.getElementById(`d${id}`)?.remove();
  }
}

function configured(
  drawer: Drawer,
  { module, scheme }: { module: MermaidModule; scheme: ColorScheme },
): boolean {
  if (drawer.initialized === scheme) return true;
  const config = drawer.ports.config(scheme);
  if (config === null) return false;
  drawer.initialized = null;
  module.initialize(config);
  drawer.initialized = scheme;
  return true;
}

async function readyToRender(
  drawer: Drawer,
  { module, source, scheme, signal }: Turn & { module: MermaidModule },
): Promise<Readiness> {
  try {
    await drawer.ports.settled();
    if (signal.aborted || !configured(drawer, { module, scheme })) {
      return "given-up";
    }
  } catch {
    return failure("syntax");
  }
  try {
    await module.parse(source);
    return "ready";
  } catch (error) {
    return failureOf(error, source);
  }
}

async function drawNow(
  drawer: Drawer,
  turn: Turn,
): Promise<DiagramResult | null> {
  let module: MermaidModule;
  try {
    module = await drawer.module();
  } catch {
    return failure("not-loaded");
  }
  if (turn.signal.aborted) return null;
  const readiness = await readyToRender(drawer, { ...turn, module });
  if (readiness === "given-up") return null;
  if (readiness !== "ready") return readiness;
  drawer.drawn += 1;
  const id = `vkd${drawer.drawn}b`;
  const svg = await rendered(drawer, { module, id, source: turn.source });
  if (svg === null) return failure("syntax");
  const clean = sanitizeSvg(svg);
  if (clean.status === "reaches-outside") return failure("loads-url");
  if (clean.status === "unreadable") return failure("syntax");
  return {
    status: "drawn",
    svg: clean.svg,
    id,
    width: clean.width,
    height: clean.height,
  };
}

function loader(ports: DiagramPorts): () => Promise<MermaidModule> {
  let loading: Promise<MermaidModule> | null = null;
  return () => {
    loading ??= ports.load().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}

export function createDiagramEngine(ports: DiagramPorts): DiagramEngine {
  const remembered = new Map<string, DiagramResult>();
  const drawer: Drawer = {
    ports,
    module: loader(ports),
    initialized: null,
    drawn: 0,
  };
  let turns: Promise<unknown> = Promise.resolve();

  const keyOf = ({ source, scheme }: DiagramRequest) =>
    `${ports.version}\n${scheme}\n${source}`;

  const recall = (key: string): DiagramResult | null => {
    const result = remembered.get(key) ?? null;
    if (result !== null) {
      remembered.delete(key);
      remembered.set(key, result);
    }
    return result;
  };

  const remember = (key: string, result: DiagramResult): DiagramResult => {
    if (result.status === "failed" && result.reason === "not-loaded") {
      return result;
    }
    remembered.set(key, result);
    for (const oldest of remembered.keys()) {
      if (remembered.size <= REMEMBERED) break;
      remembered.delete(oldest);
    }
    return result;
  };

  const turnOf = (request: DiagramRequest, signal: AbortSignal) => {
    const key = keyOf(request);
    const turn = turns.then(async () => {
      if (signal.aborted) return null;
      const known = recall(key);
      if (known !== null) return known;
      const result = await drawNow(drawer, { ...request, signal });
      return result === null ? null : remember(key, result);
    });
    turns = turn.catch(() => null);
    return turn;
  };

  return {
    known: (request) => recall(keyOf(request)),
    draw: async (request, signal) => {
      const key = keyOf(request);
      const known = recall(key);
      if (known !== null) return known;
      const refusal = refusalOf(request.source);
      if (refusal !== null) return remember(key, refusal);
      return turnOf(request, signal);
    },
  };
}
