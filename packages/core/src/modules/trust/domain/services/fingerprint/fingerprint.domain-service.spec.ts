import { FingerprintDomainService } from "@repo/core/modules/trust/domain/services/fingerprint/fingerprint.domain-service";
import { describe, expect, it } from "vitest";

describe("FingerprintDomainService", () => {
  const fingerprints = new FingerprintDomainService();

  it("gives the SHA-256 of the script's UTF-8 bytes", () => {
    expect(fingerprints.of("#!/bin/sh\necho hi\n")).toBe(
      "299001868fb8c02fd431c336c6d058f5558c5dff5b5af5e6fe04b870a6a9cbba",
    );
    expect(fingerprints.of("é")).toBe(
      "4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c",
    );
  });

  it("tells apart two scripts that differ by one byte, a line ending included", () => {
    expect(fingerprints.of("echo hi\n")).not.toBe(
      fingerprints.of("echo hi\r\n"),
    );
  });
});
