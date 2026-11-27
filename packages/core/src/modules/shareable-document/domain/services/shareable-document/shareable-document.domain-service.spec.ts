import { ShareableDocumentDomainService } from "@repo/core/modules/shareable-document/domain/services/shareable-document/shareable-document.domain-service";
import { documentContentHash } from "@repo/server-contract/document-content";
import { SYNC_DOCUMENT_MAX_BYTES } from "@repo/server-contract/document-path";
import { describe, expect, it } from "vitest";

const FOLDER = ".verdikt/tasks/fix-login";

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("ShareableDocumentDomainService", () => {
  const shareable = new ShareableDocumentDomainService();
  const scope = { folder: FOLDER, added: new Set(["docs/notes.md"]) };

  it("takes a Markdown or HTML file named directly in the task folder", () => {
    expect(shareable.isTaskDocument(scope, `${FOLDER}/plan.md`)).toBe(true);
    expect(shareable.isTaskDocument(scope, `${FOLDER}/review.html`)).toBe(true);
  });

  it("takes an added document outside the task folder", () => {
    expect(shareable.isTaskDocument(scope, "docs/notes.md")).toBe(true);
  });

  it("refuses a nested file, another task's folder, a path not added, or a file of no document kind", () => {
    expect(shareable.isTaskDocument(scope, `${FOLDER}/deep/inner.md`)).toBe(
      false,
    );
    expect(
      shareable.isTaskDocument(scope, ".verdikt/tasks/other/plan.md"),
    ).toBe(false);
    expect(shareable.isTaskDocument(scope, "README.md")).toBe(false);
    expect(shareable.isTaskDocument(scope, `${FOLDER}/notes.txt`)).toBe(false);
  });

  it("refuses a path the shared refusal list refuses, even when added", () => {
    const added = { folder: FOLDER, added: new Set(["docs/../escape.md"]) };

    expect(shareable.isTaskDocument(added, "docs/../escape.md")).toBe(false);
    expect(shareable.isTaskDocument(scope, `${FOLDER}/%2e%2e.md`)).toBe(false);
  });

  it("refuses a copy in the shared folder, even when added, and keeps the task folder", () => {
    const shared = ".verdikt/shared/0193f5a0-7c1e-7a00-8000-000000000001";
    const added = {
      folder: FOLDER,
      added: new Set([`${shared}/plan.md`, `${shared}/repo/docs/notes.md`]),
    };

    expect(shareable.isTaskDocument(added, `${shared}/plan.md`)).toBe(false);
    expect(
      shareable.isTaskDocument(added, `${shared}/repo/docs/notes.md`),
    ).toBe(false);
    expect(shareable.isTaskDocument(added, `${FOLDER}/plan.md`)).toBe(true);
  });

  it("caps the bytes read by the document kind of the path", () => {
    expect(shareable.maxBytesOf(`${FOLDER}/plan.md`)).toBe(
      SYNC_DOCUMENT_MAX_BYTES.markdown,
    );
    expect(shareable.maxBytesOf(`${FOLDER}/notes.txt`)).toBeNull();
  });

  it("gives the fingerprint and size of text bytes within the cap", async () => {
    const bytes = bytesOf("# Plan");

    await expect(
      shareable.contentOf(`${FOLDER}/plan.md`, bytes),
    ).resolves.toEqual({
      contentHash: await documentContentHash(bytes),
      size: bytes.byteLength,
    });
  });

  it("refuses bytes over the cap, bytes that are not text, and a path of no kind", async () => {
    const big = bytesOf("x".repeat(SYNC_DOCUMENT_MAX_BYTES.markdown + 1));

    await expect(
      shareable.contentOf(`${FOLDER}/big.md`, big),
    ).resolves.toBeNull();
    await expect(
      shareable.contentOf(`${FOLDER}/plan.md`, new Uint8Array([0x23, 0])),
    ).resolves.toBeNull();
    await expect(
      shareable.contentOf(`${FOLDER}/notes.txt`, bytesOf("notes")),
    ).resolves.toBeNull();
  });
});
