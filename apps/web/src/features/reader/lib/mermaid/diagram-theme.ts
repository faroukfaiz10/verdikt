import {
  FONT_SIZE,
  type ThemeVariables,
} from "~/features/reader/lib/mermaid/diagram-config";
import { type ColourReader, type Rgba, toHex } from "~/lib/token-colour";

type TokenSource = { getPropertyValue(name: string): string };

const SURFACE = "--card";

const VARIABLE_TOKENS: readonly (readonly [string, string])[] = [
  ["background", SURFACE],
  ["mainBkg", SURFACE],
  ["primaryColor", SURFACE],
  ["primaryTextColor", "--foreground"],
  ["primaryBorderColor", "--muted-foreground"],
  ["secondaryColor", "--muted"],
  ["secondaryTextColor", "--foreground"],
  ["secondaryBorderColor", "--border"],
  ["tertiaryColor", "--muted"],
  ["tertiaryTextColor", "--foreground"],
  ["tertiaryBorderColor", "--border"],
  ["lineColor", "--muted-foreground"],
  ["textColor", "--foreground"],
  ["nodeBorder", "--muted-foreground"],
  ["nodeTextColor", "--foreground"],
  ["clusterBkg", "--muted"],
  ["clusterBorder", "--border"],
  ["titleColor", "--foreground"],
  ["edgeLabelBackground", SURFACE],
  ["noteBkgColor", "--muted"],
  ["noteTextColor", "--foreground"],
  ["noteBorderColor", "--border"],
  ["actorBkg", SURFACE],
  ["actorBorder", "--muted-foreground"],
  ["actorTextColor", "--foreground"],
  ["actorLineColor", "--border"],
  ["signalColor", "--muted-foreground"],
  ["signalTextColor", "--foreground"],
  ["labelBoxBkgColor", SURFACE],
  ["labelBoxBorderColor", "--border"],
  ["labelTextColor", "--foreground"],
  ["loopTextColor", "--foreground"],
  ["activationBkgColor", "--muted"],
  ["activationBorderColor", "--muted-foreground"],
  ["sequenceNumberColor", SURFACE],
  ["sectionBkgColor", "--muted"],
  ["altSectionBkgColor", SURFACE],
  ["gridColor", "--border"],
  ["taskBkgColor", "--muted"],
  ["taskBorderColor", "--muted-foreground"],
  ["taskTextColor", "--foreground"],
  ["taskTextDarkColor", "--foreground"],
  ["taskTextOutsideColor", "--foreground"],
  ["activeTaskBkgColor", "--border"],
  ["activeTaskBorderColor", "--muted-foreground"],
  ["doneTaskBkgColor", SURFACE],
  ["doneTaskBorderColor", "--border"],
  ["critBkgColor", "--border"],
  ["critBorderColor", "--foreground"],
  ["todayLineColor", "--foreground"],
  ["pieStrokeColor", SURFACE],
  ["pieTitleTextColor", "--foreground"],
  ["pieSectionTextColor", "--foreground"],
  ["pieLegendTextColor", "--foreground"],
  ["git0", "--muted-foreground"],
];

const OPAQUE = 255;
const DARK_BELOW = 128;

function onto(colour: Rgba, ground: Rgba | undefined): Rgba {
  const [red, green, blue, alpha] = colour;
  if (alpha >= OPAQUE || ground === undefined)
    return [red, green, blue, OPAQUE];
  const share = alpha / OPAQUE;
  const blend = (top: number, bottom: number) =>
    Math.round(top * share + bottom * (1 - share));
  return [
    blend(red, ground[0]),
    blend(green, ground[1]),
    blend(blue, ground[2]),
    OPAQUE,
  ];
}

function isDark(ground: Rgba | undefined): boolean {
  if (ground === undefined) return false;
  const [red, green, blue] = ground;
  return (red + green + blue) / 3 < DARK_BELOW;
}

export function diagramTheme(
  tokens: TokenSource,
  read: ColourReader,
): ThemeVariables {
  const colourOf = (token: string): Rgba | undefined => {
    const value = tokens.getPropertyValue(token).trim();
    return value === "" ? undefined : read(value);
  };
  const ground = colourOf(SURFACE);
  const theme: Record<string, string | boolean> = {};
  for (const [variable, token] of VARIABLE_TOKENS) {
    const colour = colourOf(token);
    if (colour !== undefined) theme[variable] = toHex(onto(colour, ground));
  }
  const fontFamily = tokens.getPropertyValue("font-family").trim();
  if (fontFamily !== "") theme.fontFamily = fontFamily;
  theme.fontSize = `${FONT_SIZE}px`;
  theme.darkMode = isDark(ground);
  return theme;
}
