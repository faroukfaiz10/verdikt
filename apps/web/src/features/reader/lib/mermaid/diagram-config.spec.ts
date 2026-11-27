import { readFileSync } from "node:fs";
import { join } from "node:path";

import mermaid, { type MermaidConfig } from "mermaid";
import { beforeEach, expect, it } from "vitest";

import {
  lockedConfig,
  MERMAID_VERSION,
} from "~/features/reader/lib/mermaid/diagram-config";

const THEME = {
  background: "#ffffff",
  primaryColor: "#ffffff",
  primaryTextColor: "#252525",
  lineColor: "#737373",
  fontFamily: "Inter Variable, sans-serif",
  fontSize: "14px",
  darkMode: false,
};

const HOSTILE_DIRECTIVE = `%%{init: {"theme":"forest","htmlLabels":true,"fontSize":30,"securityLevel":"loose","sequence":{"mirrorActors":true}}}%%
flowchart LR
  A --> B`;

const HOSTILE_FRONTMATTER = `---
config:
  theme: dark
  htmlLabels: true
  look: handDrawn
  layout: elk
  flowchart:
    htmlLabels: true
  journey:
    textPlacement: fo
  sequence:
    mirrorActors: true
---
flowchart LR
  A --> B`;

function applied(): MermaidConfig {
  const api = Reflect.get(mermaid, "mermaidAPI") as {
    getConfig(): MermaidConfig;
  };
  return api.getConfig();
}

beforeEach(() => {
  mermaid.initialize(lockedConfig(THEME));
});

it("parses a flowchart and a sequence under the locked configuration", async () => {
  await expect(mermaid.parse("flowchart LR\n  A --> B")).resolves.toMatchObject(
    { diagramType: "flowchart-v2" },
  );
  await expect(
    mermaid.parse("sequenceDiagram\n  Alice->>Bob: Hi"),
  ).resolves.toMatchObject({ diagramType: "sequence" });
});

it("starts nothing by itself and draws no error of its own", () => {
  expect(applied()).toMatchObject({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    htmlLabels: false,
    theme: "base",
    themeVariables: expect.objectContaining({ primaryTextColor: "#252525" }),
    sequence: expect.objectContaining({ mirrorActors: false }),
  });
});

it.each([
  ["a directive", HOSTILE_DIRECTIVE],
  ["a frontmatter", HOSTILE_FRONTMATTER],
])("keeps its settings against %s of the document", async (_case, source) => {
  await mermaid.parse(source);

  const config = applied();
  expect(config).toMatchObject({
    theme: "base",
    htmlLabels: false,
    look: "classic",
    layout: "dagre",
    securityLevel: "strict",
    fontSize: 14,
  });
  expect(Reflect.get(config.flowchart ?? {}, "htmlLabels")).not.toBe(true);
  expect(config.journey?.textPlacement).toBe("tspan");
  expect(config.sequence?.mirrorActors).toBe(false);
});

it("pins the version the web app depends on", () => {
  const manifest: unknown = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf8"),
  );
  expect(manifest).toMatchObject({
    dependencies: { mermaid: MERMAID_VERSION },
  });
});
