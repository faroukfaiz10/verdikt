import { DOCUMENT_FRAME_URL } from "@repo/sdk/electron-bridge";
import { describe, expect, it } from "vitest";

import { documentFrameContentSecurityPolicy } from "./content-security-policy.js";
import {
  DOCUMENT_FRAME_SHELL,
  documentFrameResponse,
} from "./document-frame.js";

describe("the document frame", () => {
  it("serves its shell under its own policy, never cached or sniffed", () => {
    const response = documentFrameResponse(DOCUMENT_FRAME_URL);

    expect(response.status).toBe(200);
    expect(response.body).toBe(DOCUMENT_FRAME_SHELL);
    expect(response.headers).toEqual({
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": documentFrameContentSecurityPolicy(),
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    });
  });

  it("answers 404 to any other address of the scheme", () => {
    for (const url of [
      "verdikt-document://frame",
      "verdikt-document://frame/x",
      "verdikt-document://other/",
      "verdikt-document://frame/?a=1",
      "verdikt-document://frame/#a",
    ]) {
      expect(documentFrameResponse(url).status).toBe(404);
    }
  });

  it("asks the page for the document, and takes it once from the page alone", () => {
    expect(DOCUMENT_FRAME_SHELL).toContain('{ type: "ready" }');
    expect(DOCUMENT_FRAME_SHELL).toContain("event.source !== parent");
    expect(DOCUMENT_FRAME_SHELL).toContain("received");
  });

  it("refuses the network, frames and the app's own origin", () => {
    const policy = documentFrameContentSecurityPolicy();

    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).toContain("img-src data:");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("'self'");
    expect(policy).not.toContain("http");
  });
});
