import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { appLinkInPage, devLinkArgs } from "./dev-link.mts";

describe("devLinkArgs", () => {
  test("starts the worktree's desktop app with the link as its argument", () => {
    assert.deepEqual(
      devLinkArgs({
        appDir: "/repo/apps/desktop",
        link: "verdikt-dev://join?server=http%3A%2F%2Flocalhost%3A3000&token=abc",
      }),
      [
        "/repo/apps/desktop",
        "verdikt-dev://join?server=http%3A%2F%2Flocalhost%3A3000&token=abc",
      ],
    );
  });
});

describe("appLinkInPage", () => {
  test("reads the app link the server's link page opens", () => {
    assert.equal(
      appLinkInPage(
        '<a class="open" href="verdikt-dev://join?server=http%3A%2F%2Flocalhost%3A3000&amp;token=abc">Open Verdikt</a>',
      ),
      "verdikt-dev://join?server=http%3A%2F%2Flocalhost%3A3000&token=abc",
    );
  });

  test("finds nothing in a page that opens no link", () => {
    assert.equal(appLinkInPage("<p>Not found</p>"), null);
  });
});
