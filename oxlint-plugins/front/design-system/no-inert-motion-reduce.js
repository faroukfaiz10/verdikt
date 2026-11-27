import { splitClassTokens } from "./class-strings.js";

export const noInertMotionReduce = {
  id: "no-inert-motion-reduce",
  meta: {
    type: "problem",
    docs: {
      description:
        "Mark a motion-reduce animation or transition important, since the reduced-motion reset of src/index.css overrides it otherwise.",
    },
    schema: [],
    messages: {
      inert:
        "`{{token}}` does nothing: under prefers-reduced-motion, `src/index.css` cuts every animation and transition to one 0.01ms run with `!important`, and a utility that is not important cannot win against it. For essential feedback that must keep moving, such as a spinner that pulses instead of spinning, mark it important: `{{important}}`. Otherwise delete it, the reset already stops the motion.",
    },
  },
  create(context) {
    const inspect = (node, text) => {
      for (const token of splitClassTokens(text)) {
        const important = importantFormOf(token);
        if (important === null) continue;
        context.report({
          node,
          messageId: "inert",
          data: { token, important },
        });
      }
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") inspect(node, node.value);
      },
      TemplateLiteral(node) {
        for (const quasi of node.quasis)
          inspect(node, quasi.value.cooked ?? quasi.value.raw);
      },
    };
  },
};

const motionUtility = /^(?:animate|transition|duration|delay|ease)(?:-.+)?$/;

const stillUtility = new Set(["animate-none", "transition-none"]);

function importantFormOf(token) {
  const parts = splitVariants(token);
  const utility = parts.at(-1);
  const variants = parts.slice(0, -1);
  if (!variants.includes("motion-reduce")) return null;
  if (utility.startsWith("!") || utility.endsWith("!")) return null;
  if (!motionUtility.test(utility) || stillUtility.has(utility)) return null;
  return `${token}!`;
}

function splitVariants(token) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < token.length; index += 1) {
    const character = token[index];
    if (character === "[" || character === "(") depth += 1;
    if (character === "]" || character === ")") depth -= 1;
    if (character === ":" && depth === 0) {
      parts.push(token.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(token.slice(start));
  return parts;
}
