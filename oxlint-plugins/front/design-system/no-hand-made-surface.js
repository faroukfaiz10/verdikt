import { reportedNode, visitClassStrings } from "./class-strings.js";

export const noHandMadeSurface = {
  id: "no-hand-made-surface",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Draw cards and badges with the design-system components, not with border, radius and background classes.",
    },
    schema: [],
    messages: {
      card: "These classes draw a card by hand: a border or ring, a rounded corner and a background (`{{tokens}}`). A hand-made card drifts from the radius, border and padding the design system gives every other card. Render `Card` from `~/components/ui/card`, with `CardHeader`, `CardContent` and `CardFooter` for its parts, and keep only layout classes here.",
      badge:
        "These classes draw a badge by hand: `rounded-full` with a text size, weight or line height (`{{tokens}}`). A hand-made badge drifts from the height, padding and colours of the others. Render `Badge` from `~/components/ui/badge` and pick one of its variants.",
    },
  },
  create(context) {
    return visitClassStrings(featuresOf, (root, alternatives) => {
      for (const alternative of alternatives) {
        const problem = judgeSurface(alternative);
        if (problem === null) continue;
        context.report({
          node: reportedNode(problem.parts, root),
          messageId: problem.messageId,
          data: { tokens: problem.parts.map(({ token }) => token).join(" ") },
        });
        return;
      }
    });
  },
};

const OUTLINE = 1;
const CORNER = 2;
const PAINT = 4;
const PILL = 8;
const TEXT = 16;

function featuresOf(token) {
  let features = 0;
  if (isBorder(token) || isRing(token)) features |= OUTLINE;
  if (isRounded(token)) features |= CORNER;
  if (token === "rounded-full") features |= PILL;
  if (isBackground(token)) features |= PAINT;
  if (isTextSize(token) || isFontWeight(token) || isLineHeight(token))
    features |= TEXT;
  return features;
}

function judgeSurface({ mask, reps }) {
  const has = (features) => (mask & features) === features;
  if (has(OUTLINE | CORNER | PAINT))
    return {
      messageId: "card",
      parts: [reps[OUTLINE], reps[CORNER], reps[PAINT]],
    };
  if (has(PILL | TEXT))
    return { messageId: "badge", parts: [reps[PILL], reps[TEXT]] };
  return null;
}

const backgroundKeywords = new Set([
  "transparent",
  "none",
  "inherit",
  "fixed",
  "local",
  "scroll",
  "cover",
  "contain",
  "auto",
  "center",
  "top",
  "bottom",
  "left",
  "right",
  "left-top",
  "left-bottom",
  "right-top",
  "right-bottom",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "repeat",
  "no-repeat",
]);

const backgroundPropertyPrefixes = [
  "clip-",
  "origin-",
  "blend-",
  "repeat-",
  "size-",
  "position-",
];

const textScale = /^text-(?:xs|sm|base|lg|[2-9]?xl)(?:\/.+)?$/;

const width = String.raw`(?:\d+|\[(?:length:)?[\d.]+[a-z%]*\]|\(length:[^)]+\))`;

const borderWidth = new RegExp(
  String.raw`^border(?:-[xytrblse])?(?:-${width})?$`,
);

const ringWidth = new RegExp(String.raw`^ring(?:-${width})?$`);

const zeroValue = /-(?:0|\[0(?:px|rem|em|%)?\])$/;

const cornerScale = /^rounded(?:-(?:[setblrxy]{1,2}))?(?:-[^-].*)?$/;

const fontWeights = new Set([
  "thin",
  "extralight",
  "light",
  "normal",
  "medium",
  "semibold",
  "bold",
  "extrabold",
  "black",
]);

const colourFunction =
  /^(?:#|rgba?\(|hsla?\(|hwb\(|lab\(|lch\(|oklab\(|oklch\(|color\(|color-mix\(|var\(|--)/;

function isBorder(token) {
  return borderWidth.test(token) && !zeroValue.test(token);
}

function isRing(token) {
  return ringWidth.test(token) && !zeroValue.test(token);
}

function isRounded(token) {
  return (
    cornerScale.test(token) &&
    !token.endsWith("-none") &&
    !zeroValue.test(token)
  );
}

function isBackground(token) {
  if (!token.startsWith("bg-")) return false;
  const value = token.slice("bg-".length);
  const arbitrary = /^[[(](.*)[\])](?:\/.+)?$/.exec(value);
  if (arbitrary) return isArbitraryColour(arbitrary[1]);
  return (
    !backgroundKeywords.has(value) &&
    !backgroundPropertyPrefixes.some((prefix) => value.startsWith(prefix))
  );
}

function isArbitraryColour(value) {
  const hint = /^([a-z-]+):(.*)$/.exec(value);
  if (hint) return hint[1] === "color";
  if (colourFunction.test(value)) return true;
  return /^[a-z]+$/.test(value) && !backgroundKeywords.has(value);
}

function isTextSize(token) {
  return (
    textScale.test(token) || /^text-(?:\[(?:length:)?\d|\(length:)/.test(token)
  );
}

function isFontWeight(token) {
  return (
    (token.startsWith("font-") &&
      fontWeights.has(token.slice("font-".length))) ||
    /^font-\[\d+\]$/.test(token)
  );
}

function isLineHeight(token) {
  return token.startsWith("leading-");
}
