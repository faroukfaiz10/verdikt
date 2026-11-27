import { describe, expect, it } from "vitest";

import { appPathOf, resolveAppFile } from "./app-file.js";

describe("resolveAppFile", () => {
  it("resolves files inside the root", () => {
    expect(resolveAppFile("/app/web", "/assets/index.js")).toBe(
      "/app/web/assets/index.js",
    );
  });

  it("refuses to escape the root", () => {
    expect(resolveAppFile("/app/web", "/../secret.txt")).toBeNull();
    expect(resolveAppFile("/app/web", "/%2e%2e/secret.txt")).toBeNull();
    expect(resolveAppFile("/app/web", "/..%2fweb-other/x.js")).toBeNull();
  });

  it("refuses malformed paths", () => {
    expect(resolveAppFile("/app/web", "/%E0%A4%A")).toBeNull();
    expect(resolveAppFile("/app/web", "/a%00.js")).toBeNull();
  });
});

function served(pathname: string): string {
  return appPathOf("/app/web", resolveAppFile("/app/web", pathname) ?? "");
}

describe("appPathOf", () => {
  it("names a served file by its path from the root, with forward slashes", () => {
    expect(appPathOf("/app/web", "/app/web/assets/worker.js")).toBe(
      "/assets/worker.js",
    );
    expect(appPathOf("/app/web", "/app/web/index.html")).toBe("/index.html");
    expect(appPathOf("/app/web/", "/app/web/assets/a.js")).toBe("/assets/a.js");
  });

  it("names what an encoded or dotted request resolves to, not what it asked", () => {
    expect(served("/assets/%2e%2e%2fx.wasm-worker-a.js")).toBe(
      "/x.wasm-worker-a.js",
    );
    expect(served("/assets/sub/../x.wasm-worker-a.js")).toBe(
      "/assets/x.wasm-worker-a.js",
    );
    expect(served("/assets/x%2ewasm-worker-a.js")).toBe(
      "/assets/x.wasm-worker-a.js",
    );
  });
});
