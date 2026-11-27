import { createHash, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";

import {
  CONVERSATION_CHUNK_LARGEST_BYTES,
  CONVERSATION_COPY_LARGEST_BYTES,
} from "@repo/server-contract/conversations.contract";
import { describe, expect, it } from "vitest";

import {
  type ChunkClaim,
  ChunkDomainService,
  type CopyHead,
} from "./chunk.domain-service";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

const HEAD: CopyHead = {
  organizationId: "org-1",
  owner: "member-1",
  taskId: "task-1",
  sessionId: "session-1",
  conversationId: "conversation-1",
  chunks: 2,
  rawBytes: 2000,
};

function claim(overrides: Partial<ChunkClaim> = {}): ChunkClaim {
  return {
    organizationId: "org-1",
    owner: "member-1",
    taskId: "task-1",
    sessionId: "session-1",
    conversationId: "conversation-1",
    seq: 2,
    start: 2000,
    rawSize: 500,
    hash: HASH_A,
    ...overrides,
  };
}

const chunks = new ChunkDomainService();

describe("ChunkDomainService.judge", () => {
  it("opens a copy with its first chunk, from the first byte", () => {
    expect(
      chunks.judge({
        head: null,
        claim: claim({ seq: 0, start: 0 }),
        held: null,
      }),
    ).toBe("create");
  });

  it("refuses a copy the server does not know that does not start at chunk 0, byte 0", () => {
    expect(chunks.judge({ head: null, claim: claim(), held: null })).toBe(
      "conflict",
    );
    expect(
      chunks.judge({
        head: null,
        claim: claim({ seq: 0, start: 10 }),
        held: null,
      }),
    ).toBe("conflict");
  });

  it("appends the chunk that follows the last one, at the byte after it", () => {
    expect(chunks.judge({ head: HEAD, claim: claim(), held: null })).toBe(
      "append",
    );
  });

  it("refuses a gap in the sequence or a start that is not the next byte", () => {
    expect(
      chunks.judge({ head: HEAD, claim: claim({ seq: 3 }), held: null }),
    ).toBe("conflict");
    expect(
      chunks.judge({ head: HEAD, claim: claim({ start: 1999 }), held: null }),
    ).toBe("conflict");
  });

  it("refuses a copy of another member, of another organization, or named for another conversation", () => {
    for (const other of [
      { owner: "member-2" },
      { organizationId: "org-2" },
      { conversationId: "conversation-2" },
      { sessionId: "session-2" },
      { taskId: "task-2" },
    ]) {
      expect(
        chunks.judge({ head: HEAD, claim: claim(other), held: null }),
      ).toBe("conflict");
    }
  });

  it("answers a chunk sent again with the same bytes as already there, and refuses other bytes under its number", () => {
    const held = { start: 1000, hash: HASH_A };
    expect(
      chunks.judge({ head: HEAD, claim: claim({ seq: 1, start: 1000 }), held }),
    ).toBe("already");
    expect(
      chunks.judge({
        head: HEAD,
        claim: claim({ seq: 1, start: 1000, hash: HASH_B }),
        held,
      }),
    ).toBe("conflict");
    expect(
      chunks.judge({ head: HEAD, claim: claim({ seq: 1, start: 900 }), held }),
    ).toBe("conflict");
  });

  it("refuses a chunk that takes the copy past the largest conversation the server keeps", () => {
    const full = { ...HEAD, rawBytes: CONVERSATION_COPY_LARGEST_BYTES - 100 };
    expect(
      chunks.judge({
        head: full,
        claim: claim({ start: full.rawBytes, rawSize: 100 }),
        held: null,
      }),
    ).toBe("append");
    expect(
      chunks.judge({
        head: full,
        claim: claim({ start: full.rawBytes, rawSize: 101 }),
        held: null,
      }),
    ).toBe("too-large");
  });
});

function sent(raw: Uint8Array): { gzipped: Uint8Array; hash: string } {
  return {
    gzipped: new Uint8Array(gzipSync(raw)),
    hash: createHash("sha256").update(raw).digest("hex"),
  };
}

describe("ChunkDomainService.read", () => {
  const lines = new TextEncoder().encode('{"type":"user"}\n');

  it("reads the size of bytes that unzip to the hash they were sent under", async () => {
    await expect(chunks.read(sent(lines))).resolves.toEqual({
      rawSize: lines.length,
    });
  });

  it("takes a chunk of exactly 1 MiB", async () => {
    await expect(
      chunks.read(
        sent(new Uint8Array(randomBytes(CONVERSATION_CHUNK_LARGEST_BYTES))),
      ),
    ).resolves.toEqual({ rawSize: CONVERSATION_CHUNK_LARGEST_BYTES });
  });

  it("finds bytes under another hash, or a body that is not gzip, a hash mismatch", async () => {
    await expect(
      chunks.read({ ...sent(lines), hash: "0".repeat(64) }),
    ).resolves.toBe("hash-mismatch");
    await expect(chunks.read({ ...sent(lines), gzipped: lines })).resolves.toBe(
      "hash-mismatch",
    );
  });

  it("finds a body that unzips past 1 MiB too large", async () => {
    await expect(
      chunks.read(sent(new Uint8Array(CONVERSATION_CHUNK_LARGEST_BYTES + 1))),
    ).resolves.toBe("too-large");
  });
});

describe("ChunkDomainService.hasRoom", () => {
  it("has room for a chunk up to the cap on what the organization keeps, and no further", () => {
    expect(chunks.hasRoom({ kept: 600, storedSize: 400, cap: 1000 })).toBe(
      true,
    );
    expect(chunks.hasRoom({ kept: 600, storedSize: 401, cap: 1000 })).toBe(
      false,
    );
    expect(chunks.hasRoom({ kept: 0, storedSize: 1, cap: 0 })).toBe(false);
  });
});
