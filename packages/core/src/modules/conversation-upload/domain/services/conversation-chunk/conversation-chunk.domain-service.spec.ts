import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

import { ConversationChunkDomainService } from "@repo/core/modules/conversation-upload/domain/services/conversation-chunk/conversation-chunk.domain-service";
import { describe, expect, it } from "vitest";

describe("ConversationChunkDomainService", () => {
  const chunks = new ConversationChunkDomainService();
  const raw = new TextEncoder().encode('{"type":"user"}\n');

  it("packs a chunk as the gzip of its bytes and the sha256 of the raw bytes", async () => {
    const packed = await chunks.pack(raw);

    expect(new Uint8Array(gunzipSync(packed.gzip))).toEqual(raw);
    expect(packed.hash).toBe(createHash("sha256").update(raw).digest("hex"));
  });
});
