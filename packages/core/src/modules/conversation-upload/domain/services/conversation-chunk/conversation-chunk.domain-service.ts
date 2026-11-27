import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

import { Injectable } from "@nestjs/common";

const zip = promisify(gzip);

export interface PackedChunk {
  hash: string;
  gzip: Uint8Array;
}

@Injectable()
export class ConversationChunkDomainService {
  public hashOf(raw: Uint8Array): string {
    return createHash("sha256").update(raw).digest("hex");
  }

  public async pack(raw: Uint8Array): Promise<PackedChunk> {
    return { hash: this.hashOf(raw), gzip: new Uint8Array(await zip(raw)) };
  }
}
