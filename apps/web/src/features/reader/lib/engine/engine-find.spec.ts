import { describe, expect, it } from "vitest";

import { createEngineClient } from "~/features/reader/lib/engine/engine-client";
import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type {
  EngineRequest,
  EngineResponse,
  EngineTransport,
} from "~/features/reader/lib/engine/engine-protocol";

const PARTS = ["Redis keys", "nothing here", "redis, REDIS", ""];

function found(reply: { response: EngineResponse }) {
  if (reply.response.kind !== "found") throw new Error("not found");
  return [...reply.response.rows, "/", ...reply.response.counts];
}

function ask(fields: {
  corpus: string;
  query: string;
  parts?: readonly string[];
}): EngineRequest {
  return { id: 1, kind: "find", parts: null, ...fields };
}

describe("the engine's find", () => {
  it("counts the matches of every part and keeps the corpus for the next query", async () => {
    const handle = createEngineHandler();

    expect(
      found(await handle(ask({ corpus: "a", query: "redis", parts: PARTS }))),
    ).toEqual([0, 2, "/", 1, 2]);
    expect(found(await handle(ask({ corpus: "a", query: "keys" })))).toEqual([
      0,
      "/",
      1,
    ]);
    expect(found(await handle(ask({ corpus: "a", query: "zzz" })))).toEqual([
      "/",
    ]);
  });

  it("answers failed for a corpus it does not hold", async () => {
    const handle = createEngineHandler();

    expect(await handle(ask({ corpus: "unknown", query: "redis" }))).toEqual({
      response: { id: 1, kind: "failed" },
      transfer: [],
    });
  });

  it("forgets the oldest corpus past its limit", async () => {
    const handle = createEngineHandler();
    for (const corpus of ["a", "b", "c", "d", "e"]) {
      await handle(ask({ corpus, query: "redis", parts: PARTS }));
    }

    expect(
      (await handle(ask({ corpus: "a", query: "redis" }))).response.kind,
    ).toBe("failed");
    expect(
      (await handle(ask({ corpus: "e", query: "redis" }))).response.kind,
    ).toBe("found");
  });
});

type Bench = {
  sent: EngineRequest[];
  restart: () => void;
  open: () => EngineTransport;
};

function ignore(): void {}

function bench(): Bench {
  const sent: EngineRequest[] = [];
  let handle = createEngineHandler();
  let listener: (response: EngineResponse) => void = ignore;
  return {
    sent,
    restart: () => {
      handle = createEngineHandler();
    },
    open: () => ({
      send: (request) => {
        sent.push(request);
        void handle(request).then((reply) => {
          listener(reply.response);
        });
      },
      onResponse: (next) => {
        listener = next;
      },
      onFailure: () => null,
      close: () => null,
    }),
  };
}

describe("EngineClient.find", () => {
  it("sends the parts once per corpus, then only the query", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);

    const first = await client.find({
      corpus: "a",
      parts: () => PARTS,
      query: "redis",
    });
    const second = await client.find({
      corpus: "a",
      parts: () => PARTS,
      query: "keys",
    });

    expect(first?.total).toBe(3);
    expect(second?.total).toBe(1);
    expect(
      engine.sent.map((request) => request.kind === "find" && request.parts),
    ).toEqual([PARTS, null]);
  });

  it("sends the parts again when the worker lost them", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    await client.find({ corpus: "a", parts: () => PARTS, query: "redis" });
    engine.restart();

    const tally = await client.find({
      corpus: "a",
      parts: () => PARTS,
      query: "keys",
    });

    expect(tally?.total).toBe(1);
    expect(engine.sent).toHaveLength(3);
  });

  it("lets the last request win and drops the stale answer", async () => {
    const engine = bench();
    const client = createEngineClient(engine.open);
    await client.find({ corpus: "a", parts: () => PARTS, query: "x" });
    const first = client.find({
      corpus: "a",
      parts: () => PARTS,
      query: "redis",
    });
    const last = client.find({
      corpus: "a",
      parts: () => PARTS,
      query: "keys",
    });

    expect(await first).toBeNull();
    expect((await last)?.total).toBe(1);
  });
});
