import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, resolve, win32 } from "node:path";

import { afterLastSrc, segments, toPosix } from "../../kit/paths.js";
import {
  reportedNode,
  splitClassTokens,
  visitClassStrings,
} from "./class-strings.js";

export const noRawTextStyle = {
  id: "no-raw-text-style",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Size text through the text roles declared in src/index.css.",
    },
    schema: [],
    messages: {
      sizeWithoutRole:
        "`{{token}}` is written by hand: the size is set with no text role behind it, so the type scale wanders. {{advice}}",
      greySizeByHand:
        "A text size and a grey colour are written by hand (`{{token}}`), so this text slips out of line with the rest of the muted copy. {{advice}}",
      sizeOverRole:
        "A text size is added next to the `{{role}}` role (`{{token}}`), which takes the sizing decision away from the role. Switch to the role that already carries the size you want.",
      greyedTwin:
        "`{{role}}` is turned grey by hand, rebuilding `{{twin}}` under another spelling. Use `{{twin}}`.",
    },
  },
  create(context) {
    const typeScale = loadTypeScaleFor(context.filename);
    const featuresOf = (token) => readFeatures(token, typeScale);
    return visitClassStrings(featuresOf, (root, alternatives) => {
      const problem = pickProblem(
        alternatives.map((alternative) =>
          judgeClassSet(alternative, typeScale),
        ),
      );
      if (problem === undefined) return;
      const { parts, ...report } = problem;
      context.report({ node: reportedNode(parts, root), ...report });
    });
  },
};

const SIZE = 1;
const GREY = 2;
const ROLE = 4;
const TWINNED = 8;

const scaleNames = new Set([
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "7xl",
  "8xl",
  "9xl",
]);

const sizeDataTypes = new Set([
  "length",
  "percentage",
  "absolute-size",
  "relative-size",
]);

const sizeKeywords = new Set([
  "xx-small",
  "x-small",
  "small",
  "medium",
  "large",
  "x-large",
  "xx-large",
  "xxx-large",
  "larger",
  "smaller",
]);

const unitAxes = ["w", "h", "i", "b", "min", "max"];

const lengthUnitFamilies = {
  percentage: ["%"],
  absolute: ["cm", "mm", "q", "in", "pc", "pt", "px"],
  fontRelative: ["em", "ex", "ch", "cap", "ic", "lh"].flatMap((unit) => [
    unit,
    `r${unit}`,
  ]),
  viewport: ["", "s", "l", "d"].flatMap((flavour) =>
    unitAxes.map((axis) => `${flavour}v${axis}`),
  ),
  container: unitAxes.map((axis) => `cq${axis}`),
};

const lengthUnits = new Set(Object.values(lengthUnitFamilies).flat());

const mathFunctionNames = new Set([
  "calc",
  "min",
  "max",
  "clamp",
  "round",
  "mod",
  "rem",
  "abs",
  "sign",
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "atan2",
  "pow",
  "sqrt",
  "hypot",
  "log",
  "exp",
]);

const greyPaletteHues = new Set(["gray", "neutral", "zinc", "slate", "stone"]);

const genericAdvice = "Pick the matching text role from `src/index.css`.";

const roleListing = new Intl.ListFormat("en-GB", { type: "disjunction" });

const typeScaleByStylesheet = new Map();

function pickProblem(problems) {
  const found = problems.filter(Boolean);
  return (
    found.find(({ messageId }) => messageId === "greySizeByHand") ?? found[0]
  );
}

function readFeatures(token, typeScale) {
  let features = 0;
  if (readSize(token)) features |= SIZE;
  if (isGreyToken(token)) features |= GREY;
  const role = typeScale.byClassName.get(token);
  if (role) features |= ROLE;
  if (role?.twin) features |= TWINNED;
  return features;
}

function judgeClassSet({ mask, reps }, typeScale) {
  const has = (feature) => (mask & feature) !== 0;
  const size = has(SIZE) ? readSize(reps[SIZE].token) : null;
  if (!has(ROLE)) {
    if (size === null) return null;
    if (has(GREY))
      return {
        messageId: "greySizeByHand",
        parts: [reps[SIZE], reps[GREY]],
        data: {
          token: size.token,
          advice: adviseFromPool(typeScale.mutedSized, size, adviseNearestGrey),
        },
      };
    return {
      messageId: "sizeWithoutRole",
      parts: [reps[SIZE]],
      data: {
        token: size.token,
        advice: adviseFromPool(typeScale.sized, size, describeOtherSteps),
      },
    };
  }
  if (size !== null)
    return {
      messageId: "sizeOverRole",
      parts: [reps[ROLE], reps[SIZE]],
      data: { token: size.token, role: reps[ROLE].token },
    };
  if (!has(GREY) || !has(TWINNED)) return null;
  const role = typeScale.byClassName.get(reps[TWINNED].token);
  return {
    messageId: "greyedTwin",
    parts: [reps[TWINNED], reps[GREY]],
    data: { role: role.className, twin: role.twin.className },
  };
}

function adviseFromPool(pool, size, adviseWhenNoneMatches) {
  if (pool.length === 0) return genericAdvice;
  const matching = pool.filter((role) => role.step === size.step);
  return matching.length > 0
    ? `Use ${listRoleChoices(matching)}.`
    : adviseWhenNoneMatches(pool);
}

function adviseNearestGrey(mutedSized) {
  return `Use whichever grey role is nearest: ${listRoleChoices(mutedSized)}.`;
}

function describeOtherSteps(sized) {
  const groups = Map.groupBy(sized, (role) => role.step);
  const described = [...groups].map(
    ([step, members]) =>
      `\`text-${step}\` (${members.map(quoteRole).join(", ")})`,
  );
  return `None of the roles has this size: ${described.join(", ")}; choose the nearest.`;
}

function listRoleChoices(roles) {
  return roleListing.format(roles.map(quoteRole));
}

function quoteRole(role) {
  return `\`${role.className}\``;
}

function readSize(token) {
  const step = readScaleSize(token);
  if (step !== null) return { token, step };
  const content = readArbitraryContent(token);
  return content !== null && isSizeValue(content)
    ? { token, step: null }
    : null;
}

function readScaleSize(token) {
  if (!token.startsWith("text-")) return null;
  const [scale, lineHeight] = splitOnFirst(token.slice("text-".length), "/");
  if (lineHeight === "") return null;
  return scaleNames.has(scale) ? scale : null;
}

function readArbitraryContent(token) {
  const open = "text-".length;
  if (token[open] !== "[") return null;
  let depth = 0;
  for (let at = open; at < token.length; at += 1) {
    if (token[at] === "[") depth += 1;
    if (token[at] === "]") depth -= 1;
    if (depth !== 0) continue;
    const tail = token.slice(at + 1);
    return tail === "" || (tail.startsWith("/") && tail.length > 1)
      ? token.slice(open + 1, at)
      : null;
  }
  return null;
}

function isSizeValue(value) {
  const colon = value.indexOf(":");
  const dataType = colon === -1 ? "" : value.slice(0, colon);
  if (isDataTypeName(dataType)) return sizeDataTypes.has(dataType);
  return isCssLength(value) || isMathCall(value) || sizeKeywords.has(value);
}

function isDataTypeName(text) {
  if (text === "" || !isLowerLetter(text[0])) return false;
  return [...text].every(
    (character) => isLowerLetter(character) || character === "-",
  );
}

function isCssLength(value) {
  if (value === "0") return true;
  let at = value[0] === "+" || value[0] === "-" ? 1 : 0;
  const integerEnd = skipDigits(value, at);
  if (integerEnd > at) {
    at = integerEnd;
    if (value[at] === "." && skipDigits(value, at + 1) > at + 1)
      at = skipDigits(value, at + 1);
  } else if (value[at] === "." && skipDigits(value, at + 1) > at + 1) {
    at = skipDigits(value, at + 1);
  } else {
    return false;
  }
  at = skipExponent(value, at);
  return lengthUnits.has(value.slice(at).toLowerCase());
}

function skipExponent(value, at) {
  if (value[at] !== "e" && value[at] !== "E") return at;
  const signed =
    value[at + 1] === "+" || value[at + 1] === "-" ? at + 2 : at + 1;
  const end = skipDigits(value, signed);
  return end > signed ? end : at;
}

function skipDigits(value, from) {
  let at = from;
  while (at < value.length && value[at] >= "0" && value[at] <= "9") at += 1;
  return at;
}

function isMathCall(value) {
  const paren = value.indexOf("(");
  if (paren === -1 || !value.endsWith(")")) return false;
  return mathFunctionNames.has(value.slice(0, paren).toLowerCase());
}

function isGreyToken(token) {
  const [base, opacity] = splitOnFirst(token, "/");
  if (opacity !== undefined && !isDigits(opacity)) return false;
  if (base === "text-muted-foreground") return true;
  if (base === "text-foreground") return opacity !== undefined;
  if (!base.startsWith("text-")) return false;
  const [hue, shade] = splitOnFirst(base.slice("text-".length), "-");
  return greyPaletteHues.has(hue) && shade !== undefined && isDigits(shade);
}

function splitOnFirst(text, separator) {
  const at = text.indexOf(separator);
  return at === -1
    ? [text]
    : [text.slice(0, at), text.slice(at + separator.length)];
}

function isDigits(text) {
  return text !== "" && skipDigits(text, 0) === text.length;
}

function isLowerLetter(character) {
  return character >= "a" && character <= "z";
}

function loadTypeScaleFor(filename) {
  const stylesheet = locateStylesheet(filename);
  if (stylesheet === null) return buildTypeScale([]);
  if (!typeScaleByStylesheet.has(stylesheet)) {
    const roles = existsSync(stylesheet)
      ? parseTextRoles(readFileSync(stylesheet, "utf8"))
      : [];
    typeScaleByStylesheet.set(stylesheet, buildTypeScale(roles));
  }
  return typeScaleByStylesheet.get(stylesheet);
}

function buildTypeScale(roles) {
  const sized = roles.filter((role) => role.step !== null);
  const byClassName = new Map(
    roles.map((role) => [
      role.className,
      { ...role, twin: role.muted ? undefined : findMutedTwin(role, roles) },
    ]),
  );
  return {
    byClassName,
    sized,
    mutedSized: sized.filter((role) => role.muted),
  };
}

function findMutedTwin(role, roles) {
  return roles.find((other) => other.muted && other.tokenSet === role.tokenSet);
}

function locateStylesheet(filename) {
  const absolute =
    isAbsolute(filename) || win32.isAbsolute(filename)
      ? toPosix(filename)
      : toPosix(resolve(filename));
  const insideSrc = afterLastSrc(absolute);
  if (insideSrc === null) return null;
  const parts = segments(absolute);
  const sourceRoot = parts.slice(0, parts.length - segments(insideSrc).length);
  const leading = absolute.startsWith("/") ? "/" : "";
  return `${leading}${sourceRoot.join("/")}/index.css`;
}

function parseTextRoles(css) {
  const partsByName = new Map();
  for (const { name, part, value } of scanRoleDeclarations(css)) {
    if (!partsByName.has(name)) partsByName.set(name, new Map());
    partsByName.get(name).set(part, value);
  }
  return [...partsByName].map(([name, parts]) => {
    const className = `text-${name}`;
    return {
      className,
      step: readRoleScale(parts.get("")),
      muted: readRuleBodies(css, `.${className}`).some(bodyAppliesGrey),
      tokenSet: serialiseTokenSet(parts),
    };
  });
}

function scanRoleDeclarations(css) {
  const declarations = [];
  let resumeAt = 0;
  for (const lineStart of listLineStarts(css)) {
    if (lineStart < resumeAt) continue;
    const declaration = readRoleDeclaration(css, lineStart);
    if (declaration === null) continue;
    declarations.push(declaration);
    resumeAt = declaration.end;
  }
  return declarations;
}

function listLineStarts(css) {
  const starts = [0];
  for (let at = 0; at < css.length; at += 1) {
    if (css[at] === "\n" || css[at] === "\r") starts.push(at + 1);
  }
  return starts;
}

function readRoleDeclaration(css, lineStart) {
  let at = lineStart;
  while (css[at] === " " || css[at] === "\t") at += 1;
  const marker = "--text-";
  if (!css.startsWith(marker, at)) return null;
  at += marker.length;
  const nameStart = at;
  at = skipLowerLetters(css, at);
  if (at === nameStart) return null;
  while (css[at] === "-" && isLowerLetter(css[at + 1] ?? ""))
    at = skipLowerLetters(css, at + 1);
  const name = css.slice(nameStart, at);
  let part = "";
  if (css.startsWith("--", at)) {
    const partStart = at + 2;
    let partEnd = partStart;
    while (isLowerLetter(css[partEnd] ?? "") || css[partEnd] === "-")
      partEnd += 1;
    if (partEnd === partStart) return null;
    part = css.slice(partStart, partEnd);
    at = partEnd;
  }
  while (at < css.length && css[at].trim() === "") at += 1;
  if (css[at] !== ":") return null;
  const semicolon = css.indexOf(";", at + 1);
  if (semicolon === -1) return null;
  return {
    name,
    part,
    value: css.slice(at + 1, semicolon).trim(),
    end: semicolon + 1,
  };
}

function skipLowerLetters(text, from) {
  let at = from;
  while (isLowerLetter(text[at] ?? "")) at += 1;
  return at;
}

function readRoleScale(mainValue) {
  const opener = "var(--text-";
  if (
    mainValue === undefined ||
    !mainValue.startsWith(opener) ||
    !mainValue.endsWith(")")
  )
    return null;
  const scale = mainValue.slice(opener.length, -1);
  const isPlain =
    scale !== "" &&
    [...scale].every(
      (character) => isLowerLetter(character) || isDigits(character),
    );
  return isPlain ? scale : null;
}

function readRuleBodies(css, selector) {
  const bodies = [];
  let from = 0;
  for (
    let found = css.indexOf(selector, from);
    found !== -1;
    found = css.indexOf(selector, from)
  ) {
    let at = found + selector.length;
    while (at < css.length && css[at].trim() === "") at += 1;
    const close = css[at] === "{" ? css.indexOf("}", at + 1) : -1;
    if (close === -1) {
      from = found + 1;
      continue;
    }
    bodies.push(css.slice(at + 1, close));
    from = close + 1;
  }
  return bodies;
}

function bodyAppliesGrey(body) {
  return splitClassTokens(body.replaceAll(";", " ")).some(isGreyToken);
}

function serialiseTokenSet(parts) {
  return Array.from(parts.keys(), String)
    .toSorted()
    .map((part) => `${part}\u0000${parts.get(part)}`)
    .join("\u0001");
}
