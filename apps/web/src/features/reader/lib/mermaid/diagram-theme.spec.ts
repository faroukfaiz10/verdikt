import { expect, it } from "vitest";

import { diagramTheme } from "~/features/reader/lib/mermaid/diagram-theme";
import type { Rgba } from "~/lib/token-colour";

const LIGHT: Record<string, string> = {
  "--foreground": "ink",
  "--card": "paper",
  "--border": "rule",
  "--muted": "mist",
  "--muted-foreground": "grey",
  "font-family": '"Inter Variable", sans-serif',
};

const DARK: Record<string, string> = {
  ...LIGHT,
  "--foreground": "chalk",
  "--card": "night",
  "--border": "veil",
  "--muted": "smoke",
};

const COLOURS: Record<string, Rgba> = {
  ink: [37, 37, 37, 255],
  paper: [255, 255, 255, 255],
  rule: [228, 228, 228, 255],
  mist: [245, 245, 245, 255],
  grey: [115, 115, 115, 255],
  chalk: [245, 245, 245, 255],
  night: [20, 20, 20, 255],
  veil: [255, 255, 255, 51],
  smoke: [40, 40, 40, 255],
};

function tokens(values: Record<string, string>) {
  return { getPropertyValue: (name: string) => values[name] ?? "" };
}

function read(colour: string): Rgba | undefined {
  return COLOURS[colour];
}

it("paints every part of a diagram with a colour of the app", () => {
  const theme = diagramTheme(tokens(LIGHT), read);

  expect(theme).toMatchObject({
    background: "#ffffff",
    primaryColor: "#ffffff",
    primaryTextColor: "#252525",
    primaryBorderColor: "#737373",
    lineColor: "#737373",
    textColor: "#252525",
    edgeLabelBackground: "#ffffff",
    clusterBkg: "#f5f5f5",
    clusterBorder: "#e4e4e4",
    noteBkgColor: "#f5f5f5",
    noteTextColor: "#252525",
    actorBkg: "#ffffff",
    signalColor: "#737373",
    labelTextColor: "#252525",
    taskTextColor: "#252525",
    fontFamily: '"Inter Variable", sans-serif',
    fontSize: "14px",
    darkMode: false,
  });
  const colours = Object.entries(theme).filter(
    ([name]) =>
      name !== "fontFamily" && name !== "fontSize" && name !== "darkMode",
  );
  expect(colours.length).toBeGreaterThanOrEqual(26);
  expect(
    colours.every(([, value]) =>
      ["#252525", "#ffffff", "#e4e4e4", "#f5f5f5", "#737373"].includes(
        String(value),
      ),
    ),
  ).toBe(true);
});

it("flattens a translucent token onto the card, since mermaid derives from it", () => {
  const theme = diagramTheme(tokens(DARK), read);

  expect(theme.clusterBorder).toBe("#434343");
  expect(theme.background).toBe("#141414");
  expect(theme.darkMode).toBe(true);
});

it("leaves out a token it cannot read, for mermaid to derive", () => {
  const theme = diagramTheme(tokens({ ...LIGHT, "--muted": "" }), read);

  expect(theme).not.toHaveProperty("clusterBkg");
  expect(theme).not.toHaveProperty("noteBkgColor");
  expect(theme.primaryTextColor).toBe("#252525");
});
