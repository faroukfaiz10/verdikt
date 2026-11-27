import { expect, it } from "vitest";

import { webLinkParts } from "~/features/terminal/lib/web-link";

it("splits a web address into its scheme, its host and the rest", () => {
  expect(webLinkParts("https://example.com/docs/a?q=1#top")).toEqual({
    href: "https://example.com/docs/a?q=1#top",
    scheme: "https://",
    host: "example.com",
    rest: "/docs/a?q=1#top",
    lookalike: false,
  });
});

it("keeps the port with the host, and leaves out a lone slash", () => {
  expect(webLinkParts("http://localhost:3000/")).toEqual({
    href: "http://localhost:3000/",
    scheme: "http://",
    host: "localhost:3000",
    rest: "",
    lookalike: false,
  });
});

it("shows the host the address really goes to, never the user and password before it", () => {
  expect(webLinkParts("https://apple.com@evil.example/login")).toMatchObject({
    host: "evil.example",
    rest: "/login",
    lookalike: false,
  });
});

it("shows a host written in another alphabet by its ASCII name, and flags it", () => {
  expect(webLinkParts("https://аpple.com/login")).toEqual({
    href: "https://xn--pple-43d.com/login",
    scheme: "https://",
    host: "xn--pple-43d.com",
    rest: "/login",
    lookalike: true,
  });
});

it("flags a host written in another alphabet through percent escapes", () => {
  expect(webLinkParts("https://%D0%B0pple.com/login")).toMatchObject({
    host: "xn--pple-43d.com",
    lookalike: true,
  });
});

it("flags a host written straight in its ASCII name, which stands for another alphabet", () => {
  expect(webLinkParts("https://XN--pple-43d.com/")?.lookalike).toBe(true);
});

it("does not flag a host written in wide letters that stand for plain ASCII", () => {
  expect(webLinkParts("https://ａpple.com/login")).toMatchObject({
    host: "apple.com",
    lookalike: false,
  });
});

it("does not flag a host that is only written oddly in ASCII", () => {
  expect(webLinkParts("http://0x7f.1/")?.lookalike).toBe(false);
});

it("does not flag an address whose path only is written in another alphabet", () => {
  expect(webLinkParts("https://example.com/привет")?.lookalike).toBe(false);
});

it.each([
  "file:///etc/passwd",
  "javascript:alert(1)",
  "mailto:someone@example.com",
  "not a url",
])("has no parts for %s, which is never a web link", (written) => {
  expect(webLinkParts(written)).toBeUndefined();
});
