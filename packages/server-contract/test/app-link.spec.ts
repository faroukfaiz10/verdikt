import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { APP_LINK_CHANNELS, AppLinkCodec } from "../src/app-link.js";

const CHANNELS_JSON = new URL(
  "../../../apps/desktop/channels.json",
  import.meta.url,
);

describe("the schemes the app registers", () => {
  it("are those of the desktop's channels, plus verdikt-dev", async () => {
    const shipped = JSON.parse(await readFile(CHANNELS_JSON, "utf8")) as Record<
      string,
      { scheme: string; productName: string }
    >;

    expect(
      Object.fromEntries(
        Object.entries(APP_LINK_CHANNELS).filter(([name]) => name !== "dev"),
      ),
    ).toEqual(
      Object.fromEntries(
        Object.entries(shipped).map(([name, { scheme, productName }]) => [
          name,
          { scheme, productName },
        ]),
      ),
    );
    expect(APP_LINK_CHANNELS.dev.scheme).toBe("verdikt-dev");
  });
});

describe("AppLinkCodec", () => {
  const codec = new AppLinkCodec("stable");
  const link = {
    kind: "join" as const,
    server: "https://verdikt.northwind.dev",
    token: "k7Qm2x9RtVbA4nLp",
  };

  it("writes the link the page and the admin share", () => {
    expect(codec.build(link)).toBe(
      "verdikt://join?server=https%3A%2F%2Fverdikt.northwind.dev&token=k7Qm2x9RtVbA4nLp",
    );
    expect(new AppLinkCodec("beta").build({ ...link, kind: "reset" })).toBe(
      "verdikt-beta://reset?server=https%3A%2F%2Fverdikt.northwind.dev&token=k7Qm2x9RtVbA4nLp",
    );
  });

  it("reads back what it writes", () => {
    expect(codec.parse(codec.build(link))).toEqual(link);
  });

  it.each([
    ["another channel's scheme", "verdikt-beta://join?server=s&token=t"],
    ["an unknown route", "verdikt://open?server=s&token=t"],
    ["a path", "verdikt://join/more?server=s&token=t"],
    ["no token", "verdikt://join?server=s"],
    ["an extra parameter", "verdikt://join?server=s&token=t&next=x"],
    ["a fragment", "verdikt://join?server=s&token=t#x"],
    ["credentials", "verdikt://me:pw@join?server=s&token=t"],
    ["no URL at all", "join"],
    ["a link too long", `verdikt://join?server=s&token=${"t".repeat(2048)}`],
  ])("refuses %s", (_case, raw) => {
    expect(codec.parse(raw)).toBeNull();
  });

  it("reads no document link as an access link", () => {
    expect(
      codec.parse(
        "verdikt://doc?server=https%3A%2F%2Fa.dev&task=t&path=plan.md",
      ),
    ).toBeNull();
  });
});

function docUrl(query: string): string {
  return `verdikt-dev://doc?${query}`;
}

describe("AppLinkCodec document links", () => {
  const codec = new AppLinkCodec("dev");
  const taskId = "0192f0a1-7c3e-7b2a-9c1d-3e4f5a6b7c8d";
  const doc = {
    server: "https://verdikt.northwind.dev",
    taskId,
    path: ".verdikt/tasks/speed-up/plan v2.md",
  };
  const valid = `server=https%3A%2F%2Fverdikt.northwind.dev&task=${taskId}&path=plan.md`;

  it("writes the link the server page opens", () => {
    expect(codec.buildDoc({ ...doc, path: "plan.md" })).toBe(docUrl(valid));
  });

  it("reads back what it writes", () => {
    const built = codec.buildDoc(doc);

    expect(built).not.toBeNull();
    expect(codec.parseDoc(built ?? "")).toEqual({ kind: "doc", ...doc });
  });

  it("accepts a local http server and a path the URL encodes", () => {
    expect(
      codec.parseDoc(
        docUrl(
          `server=http%3A%2F%2Flocalhost%3A4000&task=${taskId}&path=a%2Fb.html`,
        ),
      ),
    ).toEqual({
      kind: "doc",
      server: "http://localhost:4000",
      taskId,
      path: "a/b.html",
    });
  });

  it.each([
    ["a task id that is not a uuid", { ...doc, taskId: "8f2c" }],
    ["a path that climbs", { ...doc, path: "../secret.md" }],
    ["a path that is not a document", { ...doc, path: "notes.txt" }],
    ["a server with a path", { ...doc, server: "https://a.dev/x" }],
    ["a server that is not http", { ...doc, server: "ftp://a.dev" }],
    ["a link too long", { ...doc, path: `${"a/".repeat(1010)}x.md` }],
  ])("writes no link for %s", (_case, link) => {
    expect(codec.buildDoc(link)).toBeNull();
  });

  it.each([
    ["another channel's scheme", `verdikt://doc?${valid}`],
    ["another route", docUrl(valid).replace("//doc", "//join")],
    ["a path after the route", docUrl(valid).replace("//doc?", "//doc/x?")],
    ["an extra parameter", docUrl(`${valid}&next=x`)],
    [
      "a repeated parameter",
      docUrl(valid.replace("&path=plan.md", `&task=${taskId}`)),
    ],
    ["a missing parameter", docUrl(valid.replace("&path=plan.md", ""))],
    ["a task id that is not a uuid", docUrl(valid.replace(taskId, "8f2c"))],
    ["a dot-dot path", docUrl(valid.replace("plan.md", "..%2Fplan.md"))],
    [
      "an encoded slash in the path",
      docUrl(valid.replace("plan.md", "a%252fplan.md")),
    ],
    ["another extension", docUrl(valid.replace("plan.md", "plan.txt"))],
    ["a fragment", docUrl(`${valid}#x`)],
    ["credentials", docUrl(valid).replace("//doc", "//me:pw@doc")],
    [
      "a server that is not an origin",
      docUrl(valid.replace("dev&", "dev%2Fx&")),
    ],
    ["a link too long", docUrl(`${valid}${"a".repeat(2048)}.md`)],
    ["no URL at all", "doc"],
  ])("refuses %s", (_case, link) => {
    expect(codec.parseDoc(link)).toBeNull();
  });
});
