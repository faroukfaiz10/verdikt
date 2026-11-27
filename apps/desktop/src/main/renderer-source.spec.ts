import { describe, expect, it } from "vitest";

import { APP_ORIGIN, resolveRendererSource } from "./renderer-source.js";

describe("resolveRendererSource", () => {
  it("loads the web dev server when VERDIKT_WEB_URL is set", () => {
    expect(
      resolveRendererSource({
        env: { VERDIKT_WEB_URL: "http://localhost:5173" },
        webDistRoot: "/dist/web",
      }),
    ).toEqual({
      kind: "dev-server",
      url: "http://localhost:5173/",
      origin: "http://localhost:5173",
    });
  });

  it("serves the bundled web app through the app scheme", () => {
    expect(
      resolveRendererSource({ env: {}, webDistRoot: "/dist/web" }),
    ).toEqual({
      kind: "bundle",
      url: `${APP_ORIGIN}/`,
      origin: APP_ORIGIN,
      root: "/dist/web",
    });
  });
});
