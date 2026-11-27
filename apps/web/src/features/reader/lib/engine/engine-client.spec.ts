import { afterEach, describe, expect, it, vi } from "vitest";

import { colouringOf } from "~/features/reader/lib/engine/colouring";
import { createEngineClient } from "~/features/reader/lib/engine/engine-client";
import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type {
  ColouringInput,
  EngineRequest,
  EngineResponse,
  EngineTransport,
} from "~/features/reader/lib/engine/engine-protocol";
import { lineTokens } from "~/features/reader/lib/highlight/line-tokens";

type Bench = {
  sent: EngineRequest[];
  opened: () => number;
  closed: () => number;
  fail: () => void;
  open: () => EngineTransport;
};

const PLAN = {
  fingerprint: "plan@1",
  text: "# Plan\n\nWe limit tokens.\n",
  folder: "",
};

function bench(options: { silent?: boolean } = {}): Bench {
  const handle = createEngineHandler();
  const sent: EngineRequest[] = [];
  let opened = 0;
  let closed = 0;
  let failures: (() => void)[] = [];
  return {
    sent,
    opened: () => opened,
    closed: () => closed,
    fail: () => {
      for (const listener of failures) listener();
    },
    open: () => {
      opened += 1;
      let listeners: ((response: EngineResponse) => void)[] = [];
      failures = [];
      return {
        send: (request) => {
          sent.push(request);
          if (options.silent === true) return;
          void handle(request).then((reply) => {
            for (const listener of listeners) listener(reply.response);
          });
        },
        onResponse: (listener) => {
          listeners = [...listeners, listener];
        },
        onFailure: (listener) => {
          failures.push(listener);
        },
        close: () => {
          closed += 1;
        },
      };
    },
  };
}

function serialBench(durations: readonly number[]): Bench {
  const handle = createEngineHandler();
  const sent: EngineRequest[] = [];
  let opened = 0;
  let closed = 0;
  return {
    sent,
    opened: () => opened,
    closed: () => closed,
    fail: () => null,
    open: () => {
      opened += 1;
      let listeners: ((response: EngineResponse) => void)[] = [];
      let alive = true;
      let queue = Promise.resolve();
      const work = async (request: EngineRequest, duration: number) => {
        if (duration === Infinity) await new Promise(() => null);
        await new Promise((resolve) => setTimeout(resolve, duration));
        const reply = await handle(request);
        if (!alive) return;
        for (const listener of listeners) listener(reply.response);
      };
      return {
        send: (request) => {
          const duration = durations[sent.length] ?? 0;
          sent.push(request);
          queue = queue.then(() => work(request, duration));
        },
        onResponse: (next) => {
          listeners = [...listeners, next];
        },
        onFailure: () => null,
        close: () => {
          alive = false;
          closed += 1;
        },
      };
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createEngineClient", () => {
  it("parses a document through the engine's handler", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    const document = await client.parse(PLAN);
    expect(document.outline).toEqual([
      { anchor: "plan", level: 1, text: "Plan", block: 0 },
    ]);
    expect(engine.sent).toEqual([
      {
        id: 1,
        kind: "parse",
        fingerprint: "plan@1",
        text: PLAN.text,
        folder: "",
      },
    ]);
  });

  it("parses a fingerprint once, and shares the parse asked twice at once", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    const first = client.parse(PLAN);
    const second = client.parse(PLAN);
    expect(second).toBe(first);
    await first;
    await client.parse(PLAN);
    expect(engine.sent).toHaveLength(1);
    expect(engine.opened()).toBe(1);
  });

  it("parses the same text again for a document in another folder", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    await client.parse(PLAN);
    await client.parse({ ...PLAN, folder: "docs/" });
    expect(
      engine.sent.map((request) =>
        request.kind === "parse" ? request.folder : null,
      ),
    ).toEqual(["", "docs/"]);
    expect(
      client.parsed({ fingerprint: "plan@1", folder: "docs/" }),
    ).not.toBeNull();
  });

  it("tells who listens once a parse is known, until they stop listening", async () => {
    const client = createEngineClient(bench().open);
    const known: (string | null)[] = [];
    const stop = client.onParsed(() => {
      known.push(
        client.parsed({ fingerprint: "plan@1", folder: "" })?.outline[0]
          ?.text ?? null,
      );
    });

    await client.parse(PLAN);
    stop();
    await client.parse({ ...PLAN, folder: "docs/" });

    expect(known).toEqual(["Plan"]);
  });

  it("gives a parsed document back at once, and nothing for an unknown one", async () => {
    const client = createEngineClient(bench().open);
    expect(client.parsed({ fingerprint: "plan@1", folder: "" })).toBeNull();
    const document = await client.parse(PLAN);
    expect(client.parsed({ fingerprint: "plan@1", folder: "" })).toBe(document);
  });

  it("keeps the 32 documents read last", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    for (let index = 0; index < 33; index += 1) {
      await client.parse({
        fingerprint: `doc@${index}`,
        text: `# ${index}`,
        folder: "",
      });
      if (index === 31)
        await client.parse({ fingerprint: "doc@0", text: "", folder: "" });
    }
    expect(client.parsed({ fingerprint: "doc@0", folder: "" })).not.toBeNull();
    expect(client.parsed({ fingerprint: "doc@1", folder: "" })).toBeNull();
    expect(client.parsed({ fingerprint: "doc@32", folder: "" })).not.toBeNull();
    await client.parse({ fingerprint: "doc@1", text: "# 1", folder: "" });
    expect(engine.sent).toHaveLength(34);
  });

  it("counts a document read through parsed() as read last", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    for (let index = 0; index < 32; index += 1) {
      await client.parse({
        fingerprint: `doc@${index}`,
        text: `# ${index}`,
        folder: "",
      });
    }
    expect(client.parsed({ fingerprint: "doc@0", folder: "" })).not.toBeNull();
    await client.parse({ fingerprint: "doc@32", text: "# 32", folder: "" });
    expect(client.parsed({ fingerprint: "doc@0", folder: "" })).not.toBeNull();
    expect(client.parsed({ fingerprint: "doc@1", folder: "" })).toBeNull();
  });

  it("rejects what is waiting when the engine dies, then opens a new one", async () => {
    const engine = bench({ silent: true });
    const client = createEngineClient(engine.open);
    const waiting = client.parse(PLAN);
    engine.fail();
    await expect(waiting).rejects.toThrow("could not parse");
    expect(client.parsed({ fingerprint: "plan@1", folder: "" })).toBeNull();
    void client.parse(PLAN).catch(() => null);
    expect(engine.opened()).toBe(2);
    expect(engine.sent).toHaveLength(2);
  });

  it("rejects a document the engine could not parse, and asks again next time", async () => {
    const sent: EngineRequest[] = [];
    const listeners: ((response: EngineResponse) => void)[] = [];
    const client = createEngineClient(() => ({
      send: (request) => {
        sent.push(request);
        queueMicrotask(() => {
          for (const listener of listeners) {
            listener({ id: 99, kind: "failed" });
            listener({ id: request.id, kind: "failed" });
          }
        });
      },
      onResponse: (listener) => {
        listeners.push(listener);
      },
      onFailure: () => null,
      close: () => null,
    }));
    await expect(client.parse(PLAN)).rejects.toThrow("could not parse");
    await expect(client.parse(PLAN)).rejects.toThrow("could not parse");
    expect(sent.map((request) => request.id)).toEqual([1, 2]);
  });

  it("stops the engine when a parse takes more than 5 s", async () => {
    vi.useFakeTimers();
    const engine = bench({ silent: true });
    const client = createEngineClient(engine.open);
    const waiting = client.parse(PLAN);
    const outcome = waiting.then(
      () => "parsed",
      () => "rejected",
    );
    await vi.advanceTimersByTimeAsync(4999);
    expect(engine.closed()).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(await outcome).toBe("rejected");
    expect(engine.closed()).toBe(1);
    engine.fail();
    expect(engine.closed()).toBe(1);
  });

  it("times each parse from when the engine starts it, not from when it was asked", async () => {
    vi.useFakeTimers();
    const engine = serialBench([3000, 3000, 3000]);
    const client = createEngineClient(engine.open);
    const outcomes = ["a", "b", "c"].map((name) =>
      client.parse({ fingerprint: name, text: `# ${name}`, folder: "" }).then(
        () => "parsed",
        () => "rejected",
      ),
    );
    await vi.advanceTimersByTimeAsync(9000);
    expect(await Promise.all(outcomes)).toEqual(["parsed", "parsed", "parsed"]);
    expect(engine.closed()).toBe(0);
  });

  it("stops a stuck parse alone, and sends what waited behind it to a new engine", async () => {
    vi.useFakeTimers();
    const engine = serialBench([Infinity, 1000]);
    const client = createEngineClient(engine.open);
    const stuck = client
      .parse({ fingerprint: "stuck", text: "# Stuck", folder: "" })
      .then(
        () => "parsed",
        () => "rejected",
      );
    const queued = client.parse({
      fingerprint: "queued",
      text: "# Queued",
      folder: "",
    });
    await vi.advanceTimersByTimeAsync(5000);
    expect(await stuck).toBe("rejected");
    expect(engine.closed()).toBe(1);
    expect(engine.opened()).toBe(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await queued).outline[0]?.text).toBe("Queued");
    expect(
      engine.sent.map((request) =>
        request.kind === "parse" ? request.fingerprint : null,
      ),
    ).toEqual(["stuck", "queued", "queued"]);
  });

  it("opens the engine ahead of the first document", () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    client.warm();
    client.warm();
    expect(engine.opened()).toBe(1);
    expect(engine.sent).toEqual([]);
  });
});

const SNIPPET = {
  fingerprint: "plan@1",
  target: { kind: "block", index: 3 },
  language: "ts",
  code: "const answer = 42;",
} as const;

function block(index: number) {
  return { kind: "block", index } as const;
}

function sized(index: number, mebibytes: number) {
  return { ...SNIPPET, target: block(index), code: "x".repeat(mebibytes) };
}

function ask(input: ColouringInput) {
  const colouring = colouringOf(input);
  if (colouring === null) throw new Error(`No colouring for ${input.language}`);
  return { ...colouring, code: input.code };
}

function keyOf(input: ColouringInput): string {
  return ask(input).key;
}

function answering(answer: (request: EngineRequest) => EngineResponse) {
  const sent: EngineRequest[] = [];
  const listeners: ((response: EngineResponse) => void)[] = [];
  return {
    sent,
    open: (): EngineTransport => ({
      send: (request) => {
        sent.push(request);
        queueMicrotask(() => {
          for (const listener of listeners) listener(answer(request));
        });
      },
      onResponse: (listener) => {
        listeners.push(listener);
      },
      onFailure: () => null,
      close: () => null,
    }),
  };
}

function inksOf(tokens: Uint32Array | null) {
  return tokens === null
    ? null
    : lineTokens(tokens, 0).map((token) => token.ink);
}

describe("createEngineClient tokens", () => {
  it("colours a block through the engine's handler, in the engine's language", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    expect(inksOf(await client.tokens(ask(SNIPPET)))).toEqual([
      "keyword",
      "number",
    ]);
    expect(engine.sent).toEqual([
      { id: 1, kind: "tokens", language: "typescript", code: SNIPPET.code },
    ]);
  });

  it("asks once per colouring, and shares what is asked twice at once", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    const first = client.tokens(ask(SNIPPET));
    expect(client.tokens(ask(SNIPPET))).toBe(first);
    expect(client.knownTokens(keyOf(SNIPPET))).toBeNull();
    const tokens = await first;
    expect(client.knownTokens(keyOf(SNIPPET))).toBe(tokens);
    await client.tokens(ask({ ...SNIPPET, language: "typescript" }));
    await client.tokens(ask({ ...SNIPPET, target: block(4) }));
    await client.tokens(ask({ ...SNIPPET, fingerprint: "plan@2" }));
    expect(engine.sent).toHaveLength(3);
  });

  it("leaves code over 512 KiB plain, without asking", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    const code = "x".repeat(512 * 1024);
    expect(await client.tokens(ask({ ...SNIPPET, code }))).not.toBeNull();
    expect(
      await client.tokens(
        ask({ ...SNIPPET, target: block(4), code: `${code}x` }),
      ),
    ).toBeNull();
    expect(engine.sent).toHaveLength(1);
  });

  it("gives nothing when the engine fails, and does not ask again", async () => {
    const engine = answering((request) => ({ id: request.id, kind: "failed" }));
    const client = createEngineClient(engine.open);
    expect(await client.tokens(ask(SNIPPET))).toBeNull();
    expect(client.knownTokens(keyOf(SNIPPET))).toBeNull();
    expect(await client.tokens(ask(SNIPPET))).toBeNull();
    expect(engine.sent).toHaveLength(1);
  });

  it("gives nothing when the engine dies or stalls, and does not ask again", async () => {
    vi.useFakeTimers();
    const engine = bench({ silent: true });
    const client = createEngineClient(engine.open);
    const source = { ...SNIPPET, target: { kind: "source" } } as const;
    const dead = client.tokens(ask(SNIPPET));
    engine.fail();
    expect(await dead).toBeNull();
    const stalled = client.tokens(ask(source));
    await vi.advanceTimersByTimeAsync(5000);
    expect(await stalled).toBeNull();
    expect(engine.closed()).toBe(2);
    expect(await client.tokens(ask(source))).toBeNull();
    expect(await client.tokens(ask(SNIPPET))).toBeNull();
    expect(engine.sent).toHaveLength(2);
  });

  it("does not take a parsed answer for colours", async () => {
    const engine = answering((request) => ({
      id: request.id,
      kind: "parsed",
      document: { blocks: [], outline: [], frontmatter: [], paths: [] },
    }));
    const client = createEngineClient(engine.open);
    expect(await client.tokens(ask(SNIPPET))).toBeNull();
    await expect(client.parse(PLAN)).resolves.toEqual({
      blocks: [],
      outline: [],
      frontmatter: [],
      paths: [],
    });
  });

  it("gives nothing when the engine cannot start", async () => {
    const client = createEngineClient(() => {
      throw new Error("No worker here");
    });
    expect(await client.tokens(ask(SNIPPET))).toBeNull();
    await expect(client.parse(PLAN)).rejects.toThrow("could not parse");
  });

  it("keeps the 256 colourings read last", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    for (let index = 0; index < 257; index += 1) {
      await client.tokens(ask({ ...SNIPPET, target: block(index) }));
    }
    expect(
      client.knownTokens(keyOf({ ...SNIPPET, target: block(0) })),
    ).toBeNull();
    expect(
      client.knownTokens(keyOf({ ...SNIPPET, target: block(256) })),
    ).not.toBeNull();
  });

  it("keeps no more than 32 MiB of colourings", async () => {
    const engine = answering((request) => ({
      id: request.id,
      kind: "tokens",
      tokens: new Uint32Array(
        (request.kind === "tokens" ? request.code.length : 0) * 262_144,
      ),
    }));
    const client = createEngineClient(engine.open);
    for (let index = 0; index < 4; index += 1) {
      await client.tokens(ask(sized(index, 8)));
    }
    for (let index = 0; index < 4; index += 1) {
      expect(client.knownTokens(keyOf(sized(index, 8)))).not.toBeNull();
    }
    await client.tokens(ask(sized(4, 1)));
    expect(client.knownTokens(keyOf(sized(0, 8)))).toBeNull();
    expect(client.knownTokens(keyOf(sized(1, 8)))).not.toBeNull();
    expect(client.knownTokens(keyOf(sized(4, 1)))).not.toBeNull();
    expect(engine.sent).toHaveLength(5);
  });
});

describe("createEngineHandler", () => {
  it("answers colours with their buffer handed over", async () => {
    const handle = createEngineHandler();
    const reply = await handle({
      id: 3,
      kind: "tokens",
      language: "json",
      code: "{}",
    });
    expect(reply.response.kind).toBe("tokens");
    expect(reply.transfer).toHaveLength(1);
    expect(
      reply.response.kind === "tokens" && reply.response.tokens.buffer,
    ).toBe(reply.transfer[0]);
  });

  it("loads the colour engine at the first colours asked, never for a parse", async () => {
    vi.resetModules();
    const loads = { count: 0 };
    vi.doMock("@pierre/highlights", (importActual) => {
      loads.count += 1;
      return importActual();
    });
    const fresh = await import("~/features/reader/lib/engine/engine-handler");
    const handle = fresh.createEngineHandler();
    await handle({ id: 1, kind: "parse", ...PLAN });
    expect(loads.count).toBe(0);
    await handle({ id: 2, kind: "tokens", language: "json", code: "{}" });
    await handle({ id: 3, kind: "tokens", language: "yaml", code: "a: 1" });
    expect(loads.count).toBe(1);
    vi.doUnmock("@pierre/highlights");
  });

  it("answers failed for a language it cannot colour", async () => {
    const handle = createEngineHandler();
    expect(
      await handle({ id: 4, kind: "tokens", language: "text", code: "x" }),
    ).toEqual({ response: { id: 4, kind: "failed" }, transfer: [] });
  });

  it("answers failed when the document cannot be parsed", async () => {
    const handle = createEngineHandler();
    const reply = await handle({
      id: 7,
      kind: "parse",
      fingerprint: "x",
      text: null as unknown as string,
      folder: "",
    });
    expect(reply).toEqual({
      response: { id: 7, kind: "failed" },
      transfer: [],
    });
  });
});
