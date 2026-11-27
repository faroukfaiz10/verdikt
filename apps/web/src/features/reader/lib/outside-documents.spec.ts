import type { Document, DocumentList } from "@repo/sdk";
import { describe, expect, it } from "vitest";

import {
  withAdded,
  withoutAdded,
  withOffer,
  withoutOffer,
} from "~/features/reader/lib/outside-documents";

const PROMPT: Document = {
  name: "task.md",
  path: ".verdikt/tasks/fix/task.md",
  kind: "markdown",
  title: "Fix the login",
  excerpt: "",
  modifiedAt: "2026-11-10T08:00:00.000Z",
  addedAt: null,
  initialPrompt: true,
};

const PLAN: Document = {
  ...PROMPT,
  name: "plan.md",
  path: ".verdikt/tasks/fix/plan.md",
  title: "Plan",
  initialPrompt: false,
};

const AT = "2026-11-12T08:00:00.000Z";

const OFFER = {
  path: "docs/rate-limits.md",
  modifiedAt: "2026-11-11T08:00:00.000Z",
};

const OLDER_OFFER = {
  path: "docs/a.md",
  modifiedAt: "2026-11-01T08:00:00.000Z",
};

describe("withAdded", () => {
  it("lists an added file after the initial prompt, named by its path and titled by its name", () => {
    const list: DocumentList = { documents: [PROMPT, PLAN], offers: [] };

    expect(withAdded(list, { path: "docs/page.HTML", at: AT })).toEqual({
      documents: [
        PROMPT,
        {
          name: "docs/page.HTML",
          path: "docs/page.HTML",
          kind: "html",
          title: "page.HTML",
          excerpt: "",
          modifiedAt: AT,
          addedAt: AT,
          initialPrompt: false,
        },
        PLAN,
      ],
      offers: [],
    });
  });

  it("takes an offer out of the offers, keeping when it was written", () => {
    const list: DocumentList = {
      documents: [PROMPT],
      offers: [OFFER, OLDER_OFFER],
    };

    const added = withAdded(list, { path: OFFER.path, at: AT });

    expect(added.offers).toEqual([OLDER_OFFER]);
    expect(added.documents[1]).toMatchObject({
      path: OFFER.path,
      kind: "markdown",
      modifiedAt: OFFER.modifiedAt,
      addedAt: AT,
    });
  });

  it("changes nothing for a file the list already shows", () => {
    const list: DocumentList = { documents: [PROMPT, PLAN], offers: [] };

    expect(withAdded(list, { path: PLAN.path, at: AT })).toBe(list);
  });
});

describe("withoutAdded", () => {
  const added = withAdded(
    { documents: [PROMPT, PLAN], offers: [OLDER_OFFER] },
    { path: OFFER.path, at: AT },
  );

  it("takes an added file out of the list", () => {
    expect(withoutAdded(added, { path: OFFER.path, offer: null })).toEqual({
      documents: [PROMPT, PLAN],
      offers: [OLDER_OFFER],
    });
  });

  it("gives its offer back, newest first", () => {
    expect(
      withoutAdded(added, { path: OFFER.path, offer: OFFER }).offers,
    ).toEqual([OFFER, OLDER_OFFER]);
  });

  it("leaves a document of the task folder of the same path where it is", () => {
    expect(
      withoutAdded(added, { path: PLAN.path, offer: null }).documents,
    ).toContain(PLAN);
  });
});

describe("withoutOffer", () => {
  it("takes an offer out, and leaves the documents as they are", () => {
    const list: DocumentList = {
      documents: [PROMPT],
      offers: [OFFER, OLDER_OFFER],
    };

    const without = withoutOffer(list, OFFER.path);

    expect(without).toEqual({ documents: [PROMPT], offers: [OLDER_OFFER] });
    expect(without.documents).toBe(list.documents);
  });

  it("changes nothing for a path with no offer", () => {
    const list: DocumentList = { documents: [PROMPT], offers: [OFFER] };

    expect(withoutOffer(list, "docs/other.md")).toBe(list);
  });
});

describe("withOffer", () => {
  it("gives an offer back, newest first, leaving the documents as they are", () => {
    const list: DocumentList = { documents: [PROMPT], offers: [OLDER_OFFER] };

    const back = withOffer(list, OFFER);

    expect(back).toEqual({ documents: [PROMPT], offers: [OFFER, OLDER_OFFER] });
    expect(back.documents).toBe(list.documents);
  });

  it("changes nothing for an offer already there", () => {
    const list: DocumentList = { documents: [], offers: [OFFER] };

    expect(withOffer(list, OFFER)).toBe(list);
  });
});
