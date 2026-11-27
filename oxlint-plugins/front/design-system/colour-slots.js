export const colourAttributeNames = new Set([
  "color",
  "fill",
  "stroke",
  "stopColor",
  "stop-color",
  "floodColor",
  "flood-color",
  "lightingColor",
  "lighting-color",
]);

const colourPropertyNames = new Set([
  "color",
  "background",
  "backgroundColor",
  "outline",
  "outlineColor",
  "textDecoration",
  "textDecorationColor",
  "caretColor",
  "accentColor",
  "columnRule",
  "columnRuleColor",
  "fill",
  "stroke",
  "stopColor",
  "floodColor",
  "lightingColor",
  "boxShadow",
  "textShadow",
]);

const borderSides = ["Top", "Right", "Bottom", "Left", "Block", "Inline"];
const borderEnds = ["Start", "End"];

export function readPropertyName(property) {
  if (property.computed) return null;
  const { key } = property;
  if (key.type === "Identifier") return key.name;
  return key.type === "Literal" && typeof key.value === "string"
    ? kebabToCamel(key.value)
    : null;
}

function kebabToCamel(name) {
  let result = "";
  for (let at = 0; at < name.length; at += 1) {
    const next = name[at + 1];
    if (name[at] === "-" && next !== undefined && next >= "a" && next <= "z") {
      result += next.toUpperCase();
      at += 1;
    } else {
      result += name[at];
    }
  }
  return result;
}

export function isColourPropertyName(name) {
  if (name === null) return false;
  return colourPropertyNames.has(name) || isBorderColourName(name);
}

function isBorderColourName(name) {
  if (!name.startsWith("border")) return false;
  let rest = name.slice("border".length);
  rest = dropLeadingWord(rest, borderSides);
  rest = dropLeadingWord(rest, borderEnds);
  rest = dropLeadingWord(rest, ["Color"]);
  return rest === "";
}

function dropLeadingWord(text, words) {
  const match = words.find((word) => text.startsWith(word));
  return match === undefined ? text : text.slice(match.length);
}
