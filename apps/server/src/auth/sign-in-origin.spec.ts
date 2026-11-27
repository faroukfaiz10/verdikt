import { describe, expect, it } from "vitest";

import { SignInOrigin } from "~/auth/sign-in-origin";

const PUBLIC_URL = "https://verdikt.example.com";

describe("SignInOrigin", () => {
  const origin = new SignInOrigin(PUBLIC_URL);

  it("lets a caller that names no origin sign in, as the app and curl do", () => {
    expect(origin.refusalOf({ "content-type": "application/json" })).toBeNull();
  });

  it("lets a page of the server's own public origin sign in", () => {
    expect(
      origin.refusalOf({
        origin: "https://verdikt.example.com",
        "sec-fetch-site": "same-origin",
      }),
    ).toBeNull();
  });

  it.each([
    ["another site", "https://evil.example.com"],
    ["a sibling subdomain", "https://other.example.com"],
    ["the same host over http", "http://verdikt.example.com"],
    ["the same host on another port", "https://verdikt.example.com:8443"],
    ["a host that only starts like it", "https://verdikt.example.com.evil.io"],
    ["an opaque origin", "null"],
    ["an origin that is no URL", "verdikt.example.com"],
    ["an empty origin", ""],
  ])("refuses %s", (_name, value) => {
    expect(origin.refusalOf({ origin: value })?.toJSON()).toEqual({
      defined: true,
      code: "AUTH.ORIGIN_REFUSED",
      status: 403,
      message: "This server refuses a sign-in sent by a page of another site.",
    });
  });

  it("refuses a request the browser marks cross-site, even with no origin", () => {
    expect(
      origin.refusalOf({ "sec-fetch-site": "cross-site" })?.toJSON(),
    ).toMatchObject({ code: "AUTH.ORIGIN_REFUSED", status: 403 });
  });

  it("refuses a request the browser marks cross-site that claims the server's origin", () => {
    expect(
      origin.refusalOf({
        origin: "https://verdikt.example.com",
        "sec-fetch-site": "Cross-Site",
      }),
    ).not.toBeNull();
  });

  it("lets Node's fetch through, which marks its mode and names no origin", () => {
    expect(origin.refusalOf({ "sec-fetch-mode": "cors" })).toBeNull();
  });
});
