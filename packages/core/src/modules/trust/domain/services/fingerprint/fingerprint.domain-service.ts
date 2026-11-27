import { createHash } from "node:crypto";

import { Injectable } from "@nestjs/common";

@Injectable()
export class FingerprintDomainService {
  public of(content: string): string {
    return createHash("sha256").update(content, "utf8").digest("hex");
  }
}
