import { splitClassTokens } from "./class-strings.js";
import {
  colourAttributeNames,
  isColourPropertyName,
  readPropertyName,
} from "./colour-slots.js";

export const noRawColor = {
  id: "no-raw-color",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Take every colour from the theme tokens of src/index.css instead of spelling it out.",
    },
    schema: [],
    messages: {
      colourByHand:
        "A colour is written by hand here and will not move with the theme. Take it from a token instead: `bg-primary`, `text-muted-foreground`, `bg-chart-1/15`, `text-success`, or `var(--chart-1)` when plain CSS needs a value. Missing from the theme? Declare it in `src/index.css` first.",
    },
  },
  create(context) {
    const reportColour = (node) =>
      context.report({ node, messageId: "colourByHand" });
    const inspectString = (node) => {
      const text = readStaticText(node);
      if (text === null || isImportSource(node)) return;
      if (spellsOutColour(text)) reportColour(node);
    };
    const inspectColourSlot = (value) => {
      for (const piece of collectStaticPieces(value)) {
        const text = readStaticText(piece);
        if (mentionsNamedColour(text) && !spellsOutColour(text))
          reportColour(piece);
      }
    };
    return {
      Literal: inspectString,
      TemplateLiteral: inspectString,
      JSXAttribute(node) {
        if (
          node.name.type === "JSXIdentifier" &&
          colourAttributeNames.has(node.name.name)
        )
          inspectColourSlot(node.value);
      },
      Property(node) {
        if (
          node.parent?.type === "ObjectExpression" &&
          isColourPropertyName(readPropertyName(node))
        )
          inspectColourSlot(node.value);
      },
    };
  },
};

const tailwindHues = new Set([
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose",
]);

const tailwindShades = new Set([
  "50",
  "100",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "900",
  "950",
]);

const colourUtilityPrefixes = new Set([
  "text",
  "bg",
  "border",
  "border-x",
  "border-y",
  "border-t",
  "border-r",
  "border-b",
  "border-l",
  "border-s",
  "border-e",
  "ring",
  "ring-offset",
  "inset-ring",
  "fill",
  "stroke",
  "from",
  "via",
  "to",
  "outline",
  "divide",
  "decoration",
  "shadow",
  "inset-shadow",
  "drop-shadow",
  "accent",
  "caret",
  "placeholder",
]);

const colourFunctionNames = new Set([
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "oklch",
  "oklab",
  "lab",
  "lch",
  "color",
]);

const hexCharacterLeaders = new Set([",", "(", "[", ":", "_", "'", '"', "="]);

const attributeOperators = new Set(["~", "|", "^", "$", "*"]);

const cssNamedColours = new Set(
  [
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood",
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod",
    "darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon",
    "darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray",
    "dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green",
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon",
    "lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon",
    "lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen",
    "magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue",
    "mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy",
    "oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip",
    "peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon",
    "sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue",
    "tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen",
  ]
    .join(" ")
    .split(" "),
);

const handWrittenColourSigns = [
  containsHexColour,
  containsColourFunction,
  containsPaletteClass,
];

function spellsOutColour(text) {
  const visible = dropQuotedAttributeSelectors(text);
  return handWrittenColourSigns.some((sign) => sign(visible));
}

function containsPaletteClass(text) {
  return splitClassTokens(text).some(isPaletteClass);
}

function dropQuotedAttributeSelectors(text) {
  let kept = "";
  let at = 0;
  while (at < text.length) {
    const end = text[at] === "[" ? findQuotedSelectorEnd(text, at) : -1;
    if (end === -1) {
      kept += text[at];
      at += 1;
    } else {
      at = end;
    }
  }
  return kept;
}

function findQuotedSelectorEnd(text, open) {
  let at = open + 1;
  while (at < text.length && (isWordCharacter(text[at]) || text[at] === "-"))
    at += 1;
  if (at === open + 1) return -1;
  if (attributeOperators.has(text[at])) at += 1;
  if (text[at] !== "=") return -1;
  const quote = text[at + 1];
  if (quote !== '"' && quote !== "'") return -1;
  const closingQuote = text.indexOf(quote, at + 2);
  if (closingQuote === -1 || text[closingQuote + 1] !== "]") return -1;
  return closingQuote + 2;
}

function containsHexColour(text) {
  for (
    let hash = text.indexOf("#");
    hash !== -1;
    hash = text.indexOf("#", hash + 1)
  ) {
    if (!canLeadHexColour(text[hash - 1])) continue;
    let end = hash + 1;
    while (end < text.length && isHexDigit(text[end])) end += 1;
    const digits = end - hash - 1;
    const follower = text[end];
    const endsCleanly =
      follower === undefined ||
      !(isWordCharacter(follower) || follower === "-");
    if ([3, 4, 6, 8].includes(digits) && endsCleanly) return true;
  }
  return false;
}

function canLeadHexColour(character) {
  return (
    character === undefined ||
    isWhitespace(character) ||
    hexCharacterLeaders.has(character)
  );
}

function containsColourFunction(text) {
  for (
    let paren = text.indexOf("(");
    paren !== -1;
    paren = text.indexOf("(", paren + 1)
  ) {
    let start = paren;
    while (start > 0 && isAsciiLetter(text[start - 1])) start -= 1;
    const before = text[start - 1];
    if (
      before !== undefined &&
      (isAsciiLetter(before) || isDigit(before) || before === "-")
    )
      continue;
    if (colourFunctionNames.has(text.slice(start, paren).toLowerCase()))
      return true;
  }
  return false;
}

function isPaletteClass(token) {
  const utility = readUtility(token);
  return isPaletteUtility(utility) || isArbitraryColourKeyword(utility);
}

function readUtility(token) {
  let depth = 0;
  let variantEnd = 0;
  for (let at = 0; at < token.length; at += 1) {
    if (token[at] === "[") depth += 1;
    if (token[at] === "]") depth = Math.max(0, depth - 1);
    if (token[at] === ":" && depth === 0) variantEnd = at + 1;
  }
  let utility = token.slice(variantEnd);
  if (utility.startsWith("!")) utility = utility.slice(1);
  if (utility.startsWith("-")) utility = utility.slice(1);
  return utility.endsWith("!") ? utility.slice(0, -1) : utility;
}

function isPaletteUtility(utility) {
  const slash = utility.indexOf("/");
  const colour = slash === -1 ? utility : utility.slice(0, slash);
  if (slash !== -1 && slash === utility.length - 1) return false;
  for (const prefix of colourUtilityPrefixes) {
    if (
      colour.startsWith(`${prefix}-`) &&
      isPaletteColour(colour.slice(prefix.length + 1))
    )
      return true;
  }
  return false;
}

function isPaletteColour(name) {
  if (name === "black" || name === "white") return true;
  const dash = name.lastIndexOf("-");
  return (
    tailwindHues.has(name.slice(0, dash)) &&
    tailwindShades.has(name.slice(dash + 1))
  );
}

function isArbitraryColourKeyword(utility) {
  const open = utility.indexOf("-[");
  if (open === -1 || !colourUtilityPrefixes.has(utility.slice(0, open)))
    return false;
  const inside = readBracketContent(utility, open + 1);
  return splitIntoWordRuns(inside).some(
    (run) => run === "black" || run === "white" || tailwindHues.has(run),
  );
}

function readBracketContent(text, open) {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === "[") depth += 1;
    if (text[at] === "]") depth -= 1;
    if (depth === 0) return text.slice(open + 1, at);
  }
  return text.slice(open + 1);
}

function splitIntoWordRuns(text) {
  const runs = [];
  let current = "";
  for (const character of text) {
    if (isAsciiLetter(character) || isDigit(character) || character === "-") {
      current += character;
      continue;
    }
    if (current !== "") runs.push(current);
    current = "";
  }
  if (current !== "") runs.push(current);
  return runs;
}

function mentionsNamedColour(text) {
  const visible = dropUrlPayloads(text);
  let at = 0;
  while (at < visible.length) {
    if (!isAsciiLetter(visible[at])) {
      at += 1;
      continue;
    }
    let end = at;
    while (end < visible.length && isAsciiLetter(visible[end])) end += 1;
    const before = visible[at - 1];
    const after = visible[end];
    const freeBefore =
      before === undefined ||
      !(isWordCharacter(before) || before === "#" || before === "-");
    const freeAfter =
      after === undefined ||
      !(isWordCharacter(after) || after === "(" || after === "-");
    if (
      freeBefore &&
      freeAfter &&
      cssNamedColours.has(visible.slice(at, end).toLowerCase())
    )
      return true;
    at = end;
  }
  return false;
}

function dropUrlPayloads(text) {
  const lowered = text.toLowerCase();
  let kept = "";
  let at = 0;
  for (
    let found = lowered.indexOf("url(", at);
    found !== -1;
    found = lowered.indexOf("url(", at)
  ) {
    kept += text.slice(at, found);
    at = skipUrlPayload(text, found + "url(".length);
  }
  return kept + text.slice(at);
}

function skipUrlPayload(text, start) {
  let at = start;
  while (at < text.length && isWhitespace(text[at])) at += 1;
  const quote = text[at];
  if (quote === '"' || quote === "'") {
    at += 1;
    while (at < text.length && text[at] !== quote)
      at += text[at] === "\\" ? 2 : 1;
    at += 1;
  }
  while (at < text.length && text[at] !== ")") at += text[at] === "\\" ? 2 : 1;
  return at + 1;
}

function collectStaticPieces(node) {
  if (!node) return [];
  if (readStaticText(node) !== null) return [node];
  switch (node.type) {
    case "JSXExpressionContainer":
      return collectStaticPieces(node.expression);
    case "ConditionalExpression":
      return [
        ...collectStaticPieces(node.consequent),
        ...collectStaticPieces(node.alternate),
      ];
    case "LogicalExpression":
      return [
        ...collectStaticPieces(node.left),
        ...collectStaticPieces(node.right),
      ];
    default:
      return [];
  }
}

function readStaticText(node) {
  if (node.type === "TemplateLiteral")
    return node.quasis.map(({ value }) => value.cooked ?? value.raw).join(" ");
  return node.type === "Literal" && typeof node.value === "string"
    ? node.value
    : null;
}

function isImportSource(node) {
  return (
    node.parent?.type === "ImportDeclaration" && node.parent.source === node
  );
}

function isAsciiLetter(character) {
  return (
    character !== undefined &&
    ((character >= "a" && character <= "z") ||
      (character >= "A" && character <= "Z"))
  );
}

function isDigit(character) {
  return character !== undefined && character >= "0" && character <= "9";
}

function isHexDigit(character) {
  const lowered = character.toLowerCase();
  return (
    isDigit(character) ||
    (lowered.length === 1 && lowered >= "a" && lowered <= "f")
  );
}

function isWordCharacter(character) {
  return isAsciiLetter(character) || isDigit(character) || character === "_";
}

function isWhitespace(character) {
  return character.trim() === "";
}
