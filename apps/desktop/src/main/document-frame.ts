import { DOCUMENT_FRAME_URL } from "@repo/sdk/electron-bridge";

import { documentFrameContentSecurityPolicy } from "./content-security-policy.js";

export const DOCUMENT_FRAME_SHELL = `<!doctype html>
<html><head><meta charset="utf-8"><title></title></head><body><script>
(function () {
  var received = false;
  window.addEventListener("message", function (event) {
    if (received || event.source !== parent) return;
    var data = event.data;
    if (!data || data.type !== "document" || typeof data.html !== "string") return;
    received = true;
    document.open();
    document.write(data.html);
    document.close();
  });
  parent.postMessage({ type: "ready" }, "*");
})();
</script></body></html>
`;

type DocumentFrameResponse = {
  status: 200 | 404;
  headers: Record<string, string>;
  body: string;
};

export function documentFrameResponse(url: string): DocumentFrameResponse {
  if (url !== DOCUMENT_FRAME_URL) {
    return {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
      body: "Not found",
    };
  }
  return {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": documentFrameContentSecurityPolicy(),
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    },
    body: DOCUMENT_FRAME_SHELL,
  };
}
