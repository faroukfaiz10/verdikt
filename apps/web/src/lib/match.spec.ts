import { describe, expect, it } from "vitest";

import {
  filter,
  type Hit,
  prepare,
  type Searchable,
  search,
} from "~/lib/match";

type Row = { name: string; context: string | null; activity: number };

type SourceOptions = {
  rows: readonly Row[];
  cap?: number;
  favoured?: (row: Row) => boolean;
};

const NAMES = [
  "Rate limiting on the public API",
  "Error codes for the billing service",
  "Retry failed webhooks",
  "Data retention policy",
  "Provisioning for new tenants",
  "rate-limit-headers.md",
  "Changelog for 4.2",
  "Upgrade to Postgres 17",
  "Unpin the old dependencies",
  "Lint the CSS",
  "Release 2026",
];

const TASK = "Rate limiting on the public API";

const SESSIONS: readonly Row[] = [
  { name: "Implement the middleware", context: TASK, activity: 0 },
  { name: "Rate limit options", context: TASK, activity: 0 },
  { name: "Write the docs", context: TASK, activity: 0 },
];

const named = rowsNamed(NAMES);

function rowsNamed(names: readonly string[]): Row[] {
  return names.map((name) => ({ name, context: null, activity: 0 }));
}

function candidate(row: Row) {
  return { name: row.name, context: row.context };
}

function sourceOf({
  rows,
  cap = 10,
  favoured = () => false,
}: SourceOptions): Searchable<Row> {
  return {
    cap,
    rows,
    candidate,
    favoured,
    activity: (row) => row.activity,
  };
}

function copies(rows: readonly Row[]): Row[] {
  return rows.map((row) => ({ ...row }));
}

function marked(text: string, spans: Hit<Row>["nameMarks"]): string {
  let shown = "";
  let from = 0;
  for (const [start, end] of spans) {
    shown += `${text.slice(from, start)}**${text.slice(start, end)}**`;
    from = end;
  }
  return shown + text.slice(from);
}

function displayed(hit: Hit<Row>): string {
  return hit.row.context === null
    ? marked(hit.row.name, hit.nameMarks)
    : `${marked(hit.row.name, hit.nameMarks)} | ${marked(hit.row.context, hit.contextMarks)}`;
}

function found(rows: readonly Row[], query: string): string[] {
  return search(sourceOf({ rows }), query).hits.map(displayed);
}

describe("the search rule", () => {
  it.each([
    [
      "RATE",
      [
        "**Rate** limiting on the public API",
        "**rate**-limit-headers.md",
        "Data **rete**ntion policy",
      ],
    ],
    ["é", ["**E**rror codes for the billing service"]],
    ["limiting rate", ["**Rate** **limiting** on the public API"]],
    [
      "rate  limt ",
      [
        "**Rate** **limit**ing on the public API",
        "**rate**-**limit**-headers.md",
      ],
    ],
    [
      "limt",
      [
        "Rate **limit**ing on the public API",
        "rate-**limit**-headers.md",
        "**Lint** the CSS",
      ],
    ],
    ["4.2", ["Changelog for **4**.**2**"]],
    ["17", ["Upgrade to Postgres **17**"]],
    ["provsoning", ["**Provisioning** for new tenants"]],
    [
      "raet",
      [
        "**Rate** limiting on the public API",
        "**Ret**ry failed webhooks",
        "Data **ret**ention policy",
        "**rate**-limit-headers.md",
      ],
    ],
    ["webhoosk", ["Retry failed **webhooks**"]],
    [
      "lmiit",
      ["Rate **limit**ing on the public API", "rate-**limit**-headers.md"],
    ],
  ])("finds %j, matched letters in bold", (query, expected) => {
    expect(found(named, query)).toEqual(expected);
  });

  it.each([
    ["pin", "a word only starts a word of the name"],
    ["ratelimit", "two words of the name are not one word"],
    ["rte", "a word under four letters takes no typo"],
    ["prvisonng", "two typos at most"],
    ["ilmit", "the first letter is kept"],
    ["postgres 71", "a word with a digit takes no typo"],
    ["12", "a number is matched exactly"],
    ["2025", "a long number takes no typo either"],
  ])("finds nothing for %j: %s", (query) => {
    expect(found(named, query)).toEqual([]);
  });

  it("finds nothing for an empty query, and does no work", () => {
    expect(search(sourceOf({ rows: named }), "  ")).toEqual({
      hits: [],
      work: 0,
    });
  });

  it("finds a session by the name of its task, with a word in its own name", () => {
    expect(found(SESSIONS, "rate middleware")).toEqual([
      "Implement the **middleware** | **Rate** limiting on the public API",
    ]);
  });

  it("finds a session by the name of its task alone", () => {
    expect(found(SESSIONS, "public api")).toEqual([
      "Implement the middleware | Rate limiting on the **public** **API**",
      "Rate limit options | Rate limiting on the **public** **API**",
      "Write the docs | Rate limiting on the **public** **API**",
    ]);
  });

  it("puts each word at its best place, an exact word before a typo", () => {
    expect(found(SESSIONS, "limiti")).toEqual([
      "Implement the middleware | Rate **limiti**ng on the public API",
      "Rate limit options | Rate **limiti**ng on the public API",
      "Write the docs | Rate **limiti**ng on the public API",
    ]);
  });
});

describe("the ranking", () => {
  it("puts exact words first, then a word in the context, then a typo", () => {
    const rows: Row[] = [
      { name: "Rete notes", context: null, activity: 9 },
      { name: "Notes", context: "Rate limits", activity: 5 },
      { name: "Rate notes", context: null, activity: 0 },
    ];

    expect(found(rows, "rate notes")).toEqual([
      "**Rate** **notes**",
      "**Notes** | **Rate** limits",
      "**Rete** **notes**",
    ]);
  });

  it("puts a row found in its own name before a more recent one found by its context alone", () => {
    const rows: Row[] = [
      { name: "Implement the middleware", context: TASK, activity: 9 },
      { name: "Rate limit options", context: TASK, activity: 0 },
      { name: "Docs for the API", context: TASK, activity: 0 },
    ];

    expect(found(rows, "rate limt")).toEqual([
      "**Rate** **limit** options | Rate limiting on the public API",
      "Implement the middleware | **Rate** **limit**ing on the public API",
      "Docs for the API | **Rate** **limit**ing on the public API",
    ]);
    expect(found(rows, "public api")).toEqual([
      "Docs for the **API** | Rate limiting on the **public** API",
      "Implement the middleware | Rate limiting on the **public** **API**",
      "Rate limit options | Rate limiting on the **public** **API**",
    ]);
  });

  it("breaks a tie by the most recent activity, then by the order of the list", () => {
    const rows: Row[] = [
      { name: "Rate one", context: null, activity: 1 },
      { name: "Rate two", context: null, activity: 3 },
      { name: "Rate three", context: null, activity: 3 },
      { name: "Rate four", context: null, activity: 2 },
    ];

    expect(found(rows, "rate")).toEqual([
      "**Rate** two",
      "**Rate** three",
      "**Rate** four",
      "**Rate** one",
    ]);
  });

  it("puts a favoured row before a more recent one, but never above a better band", () => {
    const rows: Row[] = [
      { name: "Rate one", context: null, activity: 9 },
      { name: "Rete favoured", context: null, activity: 0 },
      { name: "Rate favoured", context: null, activity: 0 },
      { name: "Rate two", context: null, activity: 5 },
    ];
    const source = sourceOf({
      rows,
      favoured: (row) => row.name.endsWith("favoured"),
    });

    expect(search(source, "rate").hits.map(displayed)).toEqual([
      "**Rate** favoured",
      "**Rate** one",
      "**Rate** two",
      "**Rete** favoured",
    ]);
  });

  it("keeps the best rows up to the cap of the source", () => {
    const rows = rowsNamed(["Rete a", "Rate b", "Rate c", "Rate d", "Rate e"]);

    expect(
      search(sourceOf({ rows, cap: 3 }), "rate").hits.map(
        (hit) => hit.row.name,
      ),
    ).toEqual(["Rate b", "Rate c", "Rate d"]);
  });
});

describe("the index", () => {
  it("is built once per list, and again for new rows", () => {
    const rows = rowsNamed(NAMES);
    const first = search(sourceOf({ rows }), "rate");
    const again = search(sourceOf({ rows }), "rate");
    const fresh = search(sourceOf({ rows: copies(rows) }), "rate");

    expect(again.work).toBeLessThan(first.work);
    expect(fresh.work).toBe(first.work);
  });

  it("builds only the rows a new list does not share with an indexed one", () => {
    const rows = rowsNamed(NAMES);
    search(sourceOf({ rows }), "rate");
    const added: Row = { name: "Rate card", context: null, activity: 0 };
    const grown = [...rows, added];

    const first = search(sourceOf({ rows: grown }), "rate");
    const again = search(sourceOf({ rows: grown }), "rate");

    expect(first.work - again.work).toBe("rate card".length);
  });

  it("builds ahead in slices, until nothing is left to build", () => {
    const rows = rowsNamed(NAMES);
    const source = sourceOf({ rows });
    const cold = search(sourceOf({ rows: copies(rows) }), "rate").work;
    let slice = 4;

    expect(prepare(source, () => slice-- > 0)).toBe(false);
    slice = 4;
    expect(prepare(source, () => slice-- > 0)).toBe(false);
    expect(prepare(source, () => true)).toBe(true);
    expect(prepare(source, () => false)).toBe(true);
    expect(search(source, "rate").work).toBeLessThan(cold);
  });

  it("is built once per list and candidate, so two sources may share a list", () => {
    const rows: Row[] = [
      { name: "Rate limits", context: "Webhooks", activity: 0 },
      { name: "Webhooks", context: "Rate card", activity: 0 },
    ];
    const byName = sourceOf({ rows });
    const byContext: Searchable<Row> = {
      ...byName,
      candidate: (row) => ({ name: row.context ?? "", context: null }),
    };
    const names = (source: Searchable<Row>) =>
      search(source, "rate").hits.map((hit) => hit.row.name);

    expect(names(byName)).toEqual(["Rate limits", "Webhooks"]);
    expect(names(byContext)).toEqual(["Webhooks"]);
    expect(search(byName, "rate").work).toBeLessThan(
      search(sourceOf({ rows: copies(rows) }), "rate").work,
    );
  });
});

const TITLES = [
  "Rate limiting on the public API",
  "Fix the double charge on billing webhooks",
  "Widget dark mode",
  "Migrate cron jobs to the queue",
  "Console i18n cleanup",
  "Getting started guide rewrite",
  "Retry policy for outbound webhooks",
  "Flaky checkout e2e on CI",
  "Postgres 17 upgrade plan",
  "Embed snippet loads twice on SPA pages",
  "API reference: pagination section",
  "Audit log export to CSV",
  "Keyboard navigation in the date picker",
  "Split the monolith's auth module",
  "Changelog for 4.2",
  "Slow dashboard query on large orgs",
  "SSO with Okta: SCIM provisioning",
  "Idempotency keys for POST /payments",
  "Memory leak in the event stream worker",
  "Theme tokens for partner branding",
];

const SESSION_TITLES = [
  "Implement the middleware",
  "Write the migration plan",
  "Review the open questions",
];

const DOCUMENT_TITLES = [
  "plan.md",
  "research.md",
  "rate-limit-headers.md",
  "open-questions.md",
  "design-notes.html",
  "benchmark-results.md",
  "release-checklist.md",
];

const BUDGET_QUERIES = ["r", "rate limt", "provsoning"];

const COMPARISONS_PER_CANDIDATE = 20;

type Corpus = { tasks: Row[]; sessions: Row[]; documents: Row[] };

function corpusOf(): Corpus {
  const tasks = Array.from({ length: 5000 }, (_, index) => ({
    name: `${TITLES[index % TITLES.length] ?? ""} (${index})`,
    context: null,
    activity: index,
  }));
  return {
    tasks,
    sessions: tasks.flatMap((task, index) =>
      [0, 1].map((offset) => ({
        name: SESSION_TITLES[(index + offset) % SESSION_TITLES.length] ?? "",
        context: task.name,
        activity: index,
      })),
    ),
    documents: Array.from({ length: 20_000 }, (_, index) => ({
      name: `${index}-${DOCUMENT_TITLES[index % DOCUMENT_TITLES.length] ?? ""}`,
      context: null,
      activity: index,
    })),
  };
}

function twice(corpus: Corpus): Corpus {
  return {
    tasks: [...corpus.tasks, ...corpus.tasks],
    sessions: [...corpus.sessions, ...corpus.sessions],
    documents: [...corpus.documents, ...corpus.documents],
  };
}

function sourcesOf(corpus: Corpus): Searchable<Row>[] {
  return [
    sourceOf({ rows: corpus.tasks, cap: 5 }),
    sourceOf({ rows: corpus.sessions, cap: 4 }),
    sourceOf({ rows: corpus.documents, cap: 5 }),
  ];
}

function workOf(corpus: Corpus, query: string): number {
  return sourcesOf(corpus).reduce(
    (work, source) => work + search(source, query).work,
    0,
  );
}

describe("the budget, on 5,000 tasks, their sessions and 20,000 documents", () => {
  const corpus = corpusOf();
  const doubled = twice(corpus);
  const candidates =
    corpus.tasks.length + corpus.sessions.length + corpus.documents.length;
  workOf(corpus, "warm");
  workOf(doubled, "warm");

  it("searches 35,000 candidates", () => {
    expect(candidates).toBe(35_000);
  });

  it.each(BUDGET_QUERIES)(
    "stays under its ceiling of comparisons per keystroke: %j",
    (query) => {
      expect(workOf(corpus, query)).toBeLessThanOrEqual(
        candidates * COMPARISONS_PER_CANDIDATE,
      );
    },
  );

  it.each(BUDGET_QUERIES)(
    "does no more than twice the work on twice the corpus: %j",
    (query) => {
      expect(workOf(doubled, query)).toBeLessThanOrEqual(
        2 * workOf(corpus, query),
      );
    },
  );

  it("ranks the most recent task first among those a typo finds", () => {
    const [tasks] = sourcesOf(corpus);
    const names =
      tasks === undefined
        ? []
        : search(tasks, "rate limt").hits.map((hit) => hit.row.name);

    expect(names).toEqual([
      "Rate limiting on the public API (4980)",
      "Rate limiting on the public API (4960)",
      "Rate limiting on the public API (4940)",
      "Rate limiting on the public API (4920)",
      "Rate limiting on the public API (4900)",
    ]);
  });
});

describe("filter", () => {
  const archived = rowsNamed([
    "Webhook signature rotation",
    "Rate card export",
    "Docs search with Algolia",
    "Rate limiting on the public API",
  ]);

  it("keeps every row that matches, in the order of the rows, with its marks", () => {
    const hits = filter({ rows: archived, candidate }, "rate");

    expect(hits.map((hit) => hit.row.name)).toEqual([
      "Rate card export",
      "Rate limiting on the public API",
    ]);
    expect(hits[0]?.nameMarks).toEqual([[0, 4]]);
    expect(hits[0]?.contextMarks).toEqual([]);
  });

  it("is not capped, unlike the search of the command menu", () => {
    const many = rowsNamed(
      Array.from({ length: 30 }, (_unused, index) => `Rate ${String(index)}`),
    );

    expect(filter({ rows: many, candidate }, "rate")).toHaveLength(30);
  });

  it("finds a row by its context, and marks the context only", () => {
    const hits = filter({ rows: SESSIONS, candidate }, "public");

    expect(hits).toHaveLength(3);
    expect(hits[0]?.nameMarks).toEqual([]);
    expect(hits[0]?.contextMarks).toEqual([[21, 27]]);
  });

  it("keeps every row, with no mark, for an empty query", () => {
    const hits = filter({ rows: archived, candidate }, "  ");

    expect(hits.map((hit) => hit.row)).toEqual(archived);
    expect(hits.every((hit) => hit.nameMarks.length === 0)).toBe(true);
  });

  it("finds nothing for a query no row starts", () => {
    expect(filter({ rows: archived, candidate }, "zzgl")).toEqual([]);
  });
});
