import { existsSync, readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { converter, parse, wcagLuminance } from "culori";

export const RULE = "token-contrast";
const PAGE = "background";
export const STYLESHEET = "apps/web/src/index.css";
export const TEXT = 4.5;
export const NON_TEXT = 3;
export const STATUSES = ["destructive", "success", "warning", "info"] as const;
export const SYNTAX_INKS = [
  "syntax-comment",
  "syntax-string",
  "syntax-number",
  "syntax-keyword",
  "syntax-function",
  "syntax-type",
  "syntax-property",
  "syntax-tag",
] as const;
export const INKS = [
  "muted-foreground",
  "brand",
  ...STATUSES,
  "diff-added-foreground",
  "diff-removed-foreground",
  "prose-foreground",
  "prose-muted",
  "callout-important",
  ...SYNTAX_INKS,
] as const;
export const SURFACES = ["background", "card", "code"] as const;
export const CODE = "code";
export const DIFFS = ["diff-added", "diff-removed"] as const;
export const READER_SURFACES: readonly {
  background: string;
  on: string | null;
  inks: readonly string[];
}[] = [
  {
    background: "diff-added-line",
    on: CODE,
    inks: ["code-foreground", "diff-added-foreground", ...SYNTAX_INKS],
  },
  {
    background: "diff-removed-line",
    on: CODE,
    inks: ["code-foreground", "diff-removed-foreground", ...SYNTAX_INKS],
  },
  {
    background: "diff-hunk-line",
    on: CODE,
    inks: ["muted-foreground", "syntax-comment"],
  },
  {
    background: "change-head",
    on: null,
    inks: ["foreground", "muted-foreground"],
  },
  { background: "reference-hover", on: null, inks: ["brand"] },
  {
    background: "lines-highlight",
    on: null,
    inks: ["prose-foreground", ...SYNTAX_INKS],
  },
  {
    background: "comment-highlight",
    on: null,
    inks: ["prose-foreground", ...SYNTAX_INKS],
  },
  {
    background: "comment-highlight",
    on: CODE,
    inks: ["code-foreground", ...SYNTAX_INKS],
  },
  {
    background: "comment-highlight-active",
    on: null,
    inks: ["prose-foreground", "foreground", ...SYNTAX_INKS],
  },
  {
    background: "comment-highlight-active",
    on: CODE,
    inks: ["code-foreground", ...SYNTAX_INKS],
  },
  ...DIFFS.map((background) => ({
    background,
    on: PAGE,
    inks: [`${background}-foreground`],
  })),
];
export const HUE_GAP = 30;
export const CROSS_PAIRS: readonly Pair[] = [
  ...INKS.flatMap((foreground) =>
    SURFACES.map((background) => ({
      foreground,
      background,
      on: null,
      target: TEXT,
    })),
  ),
  {
    foreground: "muted-foreground",
    background: "muted",
    on: null,
    target: TEXT,
  },
  { foreground: "ring", background: "background", on: null, target: NON_TEXT },
  ...DIFFS.flatMap((background) =>
    ["code-foreground", "muted-foreground", `${background}-foreground`].map(
      (foreground) => ({ foreground, background, on: CODE, target: TEXT }),
    ),
  ),
  ...READER_SURFACES.flatMap(({ background, on, inks }) =>
    inks.map((foreground) => ({ foreground, background, on, target: TEXT })),
  ),
];

export type Pair = {
  foreground: string;
  background: string;
  on: string | null;
  target: number;
};
type Declaration = { value: string; line: number; column: number };
type ModeName = "light" | "dark";
type Mode = {
  name: ModeName;
  selector: string;
  tokens: Map<string, Declaration>;
};
type Rgba = { r: number; g: number; b: number; alpha: number };
type Colour = { value: string; rgba: Rgba };
export type Measurement = Pair & { mode: ModeName; ratio: number };
export type Violation = {
  file: string;
  line: number;
  column: number;
  message: string;
};

const CANVAS: Rgba = { r: 1, g: 1, b: 1, alpha: 1 };
const toRgb = converter("rgb");
const toOklch = converter("oklch");

type Block = { prelude: string; declarations: Map<string, Declaration> };

function positionOf(text: string, at: number) {
  const before = text.slice(0, at).split("\n");
  return {
    line: before.length,
    column: (before.at(-1) ?? "").length + 1,
  };
}

function blocksIn(css: string): { block: Block; ancestors: string[] }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, " "),
  );
  const found: { block: Block; ancestors: string[] }[] = [];
  const stack: Block[] = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "{") {
      const block = {
        prelude: text.slice(start, index).trim(),
        declarations: new Map<string, Declaration>(),
      };
      found.push({ block, ancestors: stack.map(({ prelude }) => prelude) });
      stack.push(block);
      start = index + 1;
    } else if (char === ";" || char === "}") {
      const statement = text.slice(start, index);
      const match = /^(\s*)--([\w-]+)\s*:([\s\S]*)$/.exec(statement);
      const current = stack.at(-1);
      if (match && current) {
        const [, indent = "", name = "", value = ""] = match;
        current.declarations.set(name, {
          value: value.trim(),
          ...positionOf(text, start + indent.length),
        });
      }
      if (char === "}") stack.pop();
      start = index + 1;
    }
  }
  return found;
}

function modeOf(prelude: string, ancestors: string[]): ModeName | null {
  const selectors = prelude.split(",").map((selector) => selector.trim());
  if (selectors.some((selector) => /\.dark(?![\w-])/.test(selector)))
    return "dark";
  if (
    !selectors.some((selector) => selector === ":root" || selector === "html")
  )
    return null;
  return ancestors.some((ancestor) =>
    /prefers-color-scheme\s*:\s*dark/.test(ancestor),
  )
    ? "dark"
    : "light";
}

export function modesOf(css: string): Mode[] {
  const light: Mode = { name: "light", selector: ":root", tokens: new Map() };
  let dark: Mode | null = null;
  for (const { block, ancestors } of blocksIn(css)) {
    const name = modeOf(block.prelude, ancestors);
    if (name === null) continue;
    const mode =
      name === "dark"
        ? (dark ??= {
            name,
            selector: [...ancestors, block.prelude].join(" "),
            tokens: new Map(),
          })
        : light;
    for (const [token, declaration] of block.declarations)
      mode.tokens.set(token, declaration);
  }
  if (!dark) return [light];
  return [
    light,
    { ...dark, tokens: new Map([...light.tokens, ...dark.tokens]) },
  ];
}

export function pairsOf(tokens: Iterable<string>): Pair[] {
  const names = new Set(tokens);
  const derived = [...names]
    .filter((name) => name.endsWith("-foreground"))
    .map((name) => name.slice(0, -"-foreground".length))
    .filter((base) => names.has(base))
    .map((base) => ({
      foreground: `${base}-foreground`,
      background: base,
      on: null,
      target: TEXT,
    }));
  const page =
    names.has("foreground") && names.has(PAGE)
      ? [{ foreground: "foreground", background: PAGE, on: null, target: TEXT }]
      : [];
  const cross = CROSS_PAIRS.filter(
    ({ foreground, background, on }) =>
      names.has(foreground) &&
      names.has(background) &&
      (on === null || names.has(on)),
  );
  const seen = new Set<string>();
  return [...page, ...derived, ...cross].filter(
    ({ foreground, background, on }) => {
      const key = `${foreground} on ${nameOf({ background, on })}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
  );
}

function resolveValue(
  tokens: Mode["tokens"],
  value: string,
  depth = 0,
): string | null {
  if (depth > 10) return null;
  const reference = /^var\(\s*--([\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(value);
  if (!reference) return value;
  const [, name = "", fallback] = reference;
  const target = tokens.get(name);
  if (target) return resolveValue(tokens, target.value, depth + 1);
  return fallback === undefined
    ? null
    : resolveValue(tokens, fallback.trim(), depth + 1);
}

const clip = (channel: number | undefined) =>
  Math.min(1, Math.max(0, channel ?? 0));

export function rgbaOf(value: string): Rgba | null {
  const parsed = parse(value);
  if (!parsed) return null;
  const rgb = toRgb(parsed);
  return {
    r: clip(rgb.r),
    g: clip(rgb.g),
    b: clip(rgb.b),
    alpha: clip(parsed.alpha ?? 1),
  };
}

export function over(top: Rgba, bottom: Rgba): Rgba {
  const alpha = top.alpha + bottom.alpha * (1 - top.alpha);
  if (alpha === 0) return { r: 0, g: 0, b: 0, alpha: 0 };
  const mix = (upper: number, lower: number) =>
    (upper * top.alpha + lower * bottom.alpha * (1 - top.alpha)) / alpha;
  return {
    r: mix(top.r, bottom.r),
    g: mix(top.g, bottom.g),
    b: mix(top.b, bottom.b),
    alpha,
  };
}

const luminance = ({ r, g, b }: Rgba) =>
  wcagLuminance({ mode: "rgb", r, g, b });

export function contrast(foreground: Rgba, background: Rgba): number {
  const surface = over(background, CANVAS);
  const ink = over(foreground, surface);
  const high = Math.max(luminance(ink), luminance(surface));
  const low = Math.min(luminance(ink), luminance(surface));
  return (high + 0.05) / (low + 0.05);
}

function lightnessFor(
  value: string,
  background: Rgba,
  target: number,
): string | null {
  const parsed = parse(value);
  const colour = rgbaOf(value);
  if (!parsed || !colour) return null;
  const base = toOklch(parsed);
  const chroma = Number(base.c.toFixed(3));
  const hue = Number((base.h ?? 0).toFixed(3));
  const alpha =
    parsed.alpha === undefined || parsed.alpha === 1
      ? ""
      : ` / ${Math.round(parsed.alpha * 100)}%`;
  const written = (l: number) => `oklch(${l} ${chroma} ${hue}${alpha})`;
  const passes = (l: number): boolean => {
    const candidate = rgbaOf(written(l));
    return candidate !== null && contrast(candidate, background) >= target;
  };
  const lighter = luminance(over(colour, background)) > luminance(background);
  for (const end of lighter ? [1, 0] : [0, 1]) {
    if (!passes(end)) continue;
    let passing = end;
    let failing = base.l;
    for (let step = 0; step < 40; step += 1) {
      const middle = (passing + failing) / 2;
      if (passes(middle)) passing = middle;
      else failing = middle;
    }
    const step = end === 1 ? 0.001 : -0.001;
    let rounded = Math.round(passing * 1000) / 1000;
    while (!passes(rounded))
      rounded = Math.round((rounded + step) * 1000) / 1000;
    return written(rounded);
  }
  return null;
}

export function nameOf({
  background,
  on,
}: Pick<Pair, "background" | "on">): string {
  return on === null ? background : `${background} over ${on}`;
}

const formatRatio = (ratio: number) => `${Math.floor(ratio * 100) / 100}:1`;

function surfaceOf(
  { background, on }: Pair,
  {
    colourOf,
    page,
  }: { colourOf: (token: string) => Colour | null; page: Rgba },
): Rgba | string {
  const top = colourOf(background);
  if (top === null) return background;
  if (background === PAGE) return top.rgba;
  const ground = over(page, CANVAS);
  if (on === null) return over(top.rgba, ground);
  const base = colourOf(on);
  return base === null ? on : over(top.rgba, over(base.rgba, ground));
}

export function tokenContrast(
  css: string,
  file = STYLESHEET,
): { measurements: Measurement[]; violations: Violation[] } {
  const measurements: Measurement[] = [];
  const violations: Violation[] = [];
  for (const mode of modesOf(css)) {
    const colourOf = (token: string): Colour | null => {
      const value = resolveValue(
        mode.tokens,
        mode.tokens.get(token)?.value ?? "",
      );
      const rgba = value === null ? null : rgbaOf(value);
      return value === null || rgba === null ? null : { value, rgba };
    };
    const page = colourOf(PAGE)?.rgba ?? CANVAS;
    for (const pair of pairsOf(mode.tokens.keys())) {
      const declaration = mode.tokens.get(pair.foreground);
      const at = {
        file,
        line: declaration?.line ?? 1,
        column: declaration?.column ?? 1,
      };
      const foreground = colourOf(pair.foreground);
      const surface = surfaceOf(pair, { colourOf, page });
      if (foreground === null || typeof surface === "string") {
        const unreadable =
          typeof surface === "string" && foreground !== null
            ? surface
            : pair.foreground;
        violations.push({
          ...at,
          message: `${mode.name} (${mode.selector}): --${unreadable} is not a colour this lint can read, so ${pair.foreground} on ${nameOf(pair)} cannot be checked. Write it as a CSS colour, such as oklch(L C H) or oklch(L C H / A), or a var() of one.`,
        });
        continue;
      }
      const ratio = contrast(foreground.rgba, surface);
      measurements.push({ ...pair, mode: mode.name, ratio });
      if (ratio >= pair.target) continue;
      const kind =
        pair.target === TEXT ? "text" : "non-text, such as a focus ring";
      const suggestion = lightnessFor(foreground.value, surface, pair.target);
      const fix = suggestion
        ? `Set --${pair.foreground} to ${suggestion} in ${mode.selector}, or move --${pair.background} further from it in lightness.`
        : `No lightness of --${pair.foreground} reaches it on this background: move --${pair.background} in ${mode.selector} further from it in lightness.`;
      violations.push({
        ...at,
        message: `${mode.name} (${mode.selector}): ${pair.foreground} on ${nameOf(pair)} is ${formatRatio(ratio)}, WCAG AA needs ${pair.target}:1 for ${kind}. ${fix}`,
      });
    }
  }
  return { measurements, violations };
}

function hueOf(value: string | null): number | null {
  const parsed = value === null ? undefined : parse(value);
  if (!parsed) return null;
  const { c, h } = toOklch(parsed);
  return c < 0.02 || h === undefined ? null : h;
}

export function brandHues(css: string, file = STYLESHEET): Violation[] {
  const violations: Violation[] = [];
  for (const mode of modesOf(css)) {
    const brand = mode.tokens.get("brand");
    if (!brand) continue;
    const valueOf = (token: string) =>
      resolveValue(mode.tokens, mode.tokens.get(token)?.value ?? "");
    const brandHue = hueOf(valueOf("brand"));
    if (brandHue === null) continue;
    for (const status of STATUSES) {
      const statusHue = hueOf(valueOf(status));
      if (statusHue === null) continue;
      const gap = Math.abs(((brandHue - statusHue + 540) % 360) - 180);
      if (gap >= HUE_GAP) continue;
      violations.push({
        file,
        line: brand.line,
        column: brand.column,
        message: `${mode.name} (${mode.selector}): --brand (hue ${Math.round(brandHue)}) is ${Math.round(gap)}° from --${status} (hue ${Math.round(statusHue)}), under the ${HUE_GAP}° that keeps the brand from reading as a status. Move the hue of --${status} or of --brand further apart.`,
      });
    }
  }
  return violations;
}

function main(): void {
  const css = readFileSync(STYLESHEET, "utf8");
  const report = tokenContrast(css);
  const { measurements } = report;
  const violations = [...report.violations, ...brandHues(css)];
  const modes = [...new Set(measurements.map(({ mode }) => mode))];
  console.log(
    `${RULE}: ${measurements.length} pair(s) checked in ${STYLESHEET} (${modes.join(", ") || "no mode"})`,
  );
  for (const { file, line, column, message } of violations)
    console.error(`${file}:${line}:${column}: ${message}`);
  if (violations.length > 0) {
    console.error(
      `\n${RULE}: ${violations.length} colour token problem(s). Each X-foreground is checked on X; muted-foreground, brand, the statuses, the diff inks, the prose inks, the important callout ink and the syntax inks on background, card and code; code-foreground, muted-foreground and each diff ink on its diff background laid over code; the reader's inks, the syntax inks among them, on its diff lines (over code), change-card header, reference hover, highlighted lines and comment highlights (over the page and over code), and each diff ink on its diff background laid over the page; muted-foreground on muted and ring on background, in light and dark. Change the lightness of one side until the ratio reaches the target, keeping the hue and chroma. The brand hue also stays ${HUE_GAP}° away from every status hue.`,
    );
    process.exitCode = 1;
  }
}

const entry = process.argv[1];
if (
  entry !== undefined &&
  existsSync(entry) &&
  import.meta.url === pathToFileURL(realpathSync(entry)).href
)
  main();
