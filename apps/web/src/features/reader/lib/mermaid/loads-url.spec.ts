import { expect, it } from "vitest";

import {
  loadsUrl,
  reachesOutside,
} from "~/features/reader/lib/mermaid/loads-url";

it("lets a diagram that loads nothing through", () => {
  expect(loadsUrl("flowchart LR\n  A --> B\n  B --> C")).toBeNull();
  expect(
    loadsUrl("sequenceDiagram\n  A->>B: url is fine as a word"),
  ).toBeNull();
});

it("accepts a reference to a marker or a gradient of the diagram itself", () => {
  expect(
    loadsUrl("stateDiagram-v2\n  classDef a fill:url(#shade)\n  [*] --> A"),
  ).toBeNull();
  expect(loadsUrl("flowchart LR\n  style A stroke:url( '#edge' )")).toBeNull();
});

it("names the line of an image shape", () => {
  expect(
    loadsUrl(
      'flowchart TD\n  A --> B\n  B@{ img: "https://example.com/a.png" }',
    ),
  ).toBe(3);
});

it("names the line of the image of a shape written over several lines", () => {
  expect(
    loadsUrl(
      'flowchart TD\n  B@{\n    label: "Logo",\n    img: "https://example.com/a.png",\n    pos: "t"\n  }',
    ),
  ).toBe(4);
});

it("names the line of a style that loads a URL", () => {
  expect(
    loadsUrl(
      "stateDiagram-v2\n  [*] --> A\n  classDef bad fill:url(https://example.com/x)\n  class A bad",
    ),
  ).toBe(3);
  expect(
    loadsUrl(
      "classDiagram\n  class A\n  style A fill:url('data:image/png;base64,AAAA')",
    ),
  ).toBe(3);
});

it("sees through a CSS escape and refuses other ways to fetch", () => {
  expect(
    loadsUrl(
      "stateDiagram-v2\n  classDef bad fill:\\75 rl(https://example.com/x)",
    ),
  ).toBe(2);
  expect(
    loadsUrl(
      'flowchart LR\n  style A background:image-set("https://x.test/a.png" 1x)',
    ),
  ).toBe(2);
  expect(
    loadsUrl('flowchart LR\n  A --> B\n  %% @import "https://x.test"'),
  ).toBe(3);
});

it("names the first line that loads something", () => {
  expect(
    loadsUrl(
      "flowchart LR\n  style A fill:url(https://a.test)\n  B@{ img: 'https://b.test' }",
    ),
  ).toBe(2);
});

it("tells a text that reaches outside from one that stays in the diagram", () => {
  expect(reachesOutside("fill:url(#shade);stroke:url( '#edge' )")).toBe(false);
  expect(reachesOutside("fill:url(https://example.com/x)")).toBe(true);
  expect(reachesOutside("fill:\\75 rl(https://example.com/x)")).toBe(true);
  expect(reachesOutside('background:image-set("a.png" 1x)')).toBe(true);
  expect(reachesOutside('@import "https://example.com/a.css";')).toBe(true);
});
