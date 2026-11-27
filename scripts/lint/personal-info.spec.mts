import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  extraIdentifiers,
  identifiersToCheck,
  type Identifier,
  personalHits,
} from "./personal-info.mts";

const IDENTIFIERS: Identifier[] = [
  { value: "Robin", what: "your git name" },
  { value: "robin@corp.test", what: "your git email" },
  { value: "/Users/robin", what: "your home folder" },
  { value: "203.0.113.7", what: "an address of this machine" },
  { value: "Lo", what: "your git name" },
];

const hits = (text: string, file = "docs/notes.md") =>
  personalHits([{ file, text }], IDENTIFIERS).map(
    ({ line, what }) => `${line}: ${what}`,
  );

describe("personalHits", () => {
  test("finds the name, email, home folder and address of whoever runs it", () => {
    assert.deepEqual(
      hits(
        [
          "Signed in as robin, on branch robin/fix.",
          "Mail robin@corp.test.",
          "Logs in /Users/robin/Library.",
          "Served on http://203.0.113.7:8080/.",
        ].join("\n"),
      ),
      [
        "1: your git name",
        "2: your git name",
        "2: your git email",
        "3: your git name",
        "3: your home folder",
        "4: an address of this machine",
      ],
    );
  });

  test("also finds a possessive, as in a computer's name", () => {
    assert.deepEqual(hits("Robins-MacBook-Pro and Robin's Mac"), [
      "1: your git name",
    ]);
  });

  test("matches whole words only, and ignores identifiers too short to mean anything", () => {
    assert.deepEqual(
      hits("Robinson and Lo-fi; 203.0.113.70 is another host."),
      [],
    );
  });

  test("skips the lockfile and third-party licence texts", () => {
    assert.deepEqual(hits("Robin", "pnpm-lock.yaml"), []);
    assert.deepEqual(
      hits("Copyright Robin", "apps/desktop/third-party-licenses/x.txt"),
      [],
    );
  });
});

describe("extraIdentifiers", () => {
  test("reads one value per line of the file and a comma-separated variable, skipping comments and blanks", () => {
    assert.deepEqual(
      extraIdentifiers(
        "# my VPN address\n198.51.100.4\n\n  robin-alt@corp.test  \n",
        "robin-gh, ,other-account",
      ),
      ["198.51.100.4", "robin-alt@corp.test", "robin-gh", "other-account"].map(
        (value) => ({ value, what: "an entry of your personal list" }),
      ),
    );
  });

  test("gives nothing when neither the file nor the variable exists", () => {
    assert.deepEqual(extraIdentifiers(null, null), []);
  });

  test("an entry is found like any other identifier, without its value in the report", () => {
    assert.deepEqual(
      personalHits(
        [{ file: "docs/a.md", text: "Reach me at 198.51.100.4." }],
        extraIdentifiers("198.51.100.4", null),
      ),
      [{ file: "docs/a.md", line: 1, what: "an entry of your personal list" }],
    );
  });
});

const localIdentity = (): Identifier[] => [
  { value: "robin", what: "your git name" },
];

describe("identifiersToCheck", () => {
  const entry = { value: "robin-gh", what: "an entry of your personal list" };

  test("checks nothing, not even this machine's identity, without a personal list", () => {
    assert.deepEqual(identifiersToCheck([], localIdentity), []);
  });

  test("adds this machine's identity to the list of whoever keeps one", () => {
    assert.deepEqual(identifiersToCheck([entry], localIdentity), [
      ...localIdentity(),
      entry,
    ]);
  });
});
