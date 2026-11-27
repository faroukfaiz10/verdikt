import { fileStem, segments } from "../../kit/paths.js";

export const noComments = {
  id: "no-comments",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep source free of comments, apart from tool directives, triple-slash references and shebangs.",
    },
    schema: [],
    messages: {
      strayComment:
        "This comment will fall out of step with the code beside it. Put the reasoning in an ADR, prove the behaviour with a test, define domain words in GLOSSARY.md and give puzzling values a named constant. Permitted exceptions: oxlint-disable…, eslint-disable…, @ts-expect-error, @ts-nocheck, single-consumer-lib-disable, `/// <reference … />` and a leading `#!` line.",
      suppressionWithoutReason:
        "A suppression with no reason leaves the next reader unable to tell whether it still holds. Say why after two dashes: `// oxlint-disable-next-line no-console -- the only way to reach the terminal here`.",
    },
  },
  create(context) {
    if (isGeneratedOrDeclarationFile(context.filename)) return {};
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (isSuppressionWithoutReason(comment)) {
            context.report({
              node: comment,
              messageId: "suppressionWithoutReason",
            });
            continue;
          }
          if (isPermittedComment(comment)) continue;
          context.report({ node: comment, messageId: "strayComment" });
        }
      },
    };
  },
};

const permittedDirectives = [
  "oxlint-disable",
  "eslint-disable",
  "@ts-expect-error",
  "@ts-nocheck",
  "single-consumer-lib-disable",
];

const suppressionDirectives = [
  "oxlint-disable",
  "eslint-disable",
  "single-consumer-lib-disable",
];
const REASON = /\s--\s+\S/;

const scriptExtensions = new Set(["js", "jsx", "ts", "tsx"]);
const declarationExtensions = new Set(["ts", "mts", "cts"]);
const interpreterLineTypes = new Set(["Shebang", "Hashbang"]);

function isGeneratedOrDeclarationFile(filename) {
  const stem = fileStem(filename);
  const fileName = segments(filename).at(-1) ?? "";
  const extension = fileName.slice(stem.length + 1);
  if (stem.endsWith(".gen"))
    return scriptExtensions.has(dropModuleFlavour(extension));
  if (stem.endsWith(".d")) return declarationExtensions.has(extension);
  return false;
}

function dropModuleFlavour(extension) {
  return extension.startsWith("c") || extension.startsWith("m")
    ? extension.slice(1)
    : extension;
}

function isPermittedComment(comment) {
  if (interpreterLineTypes.has(comment.type)) return true;
  if (isTripleSlashReference(comment)) return true;
  const body = readCommentBody(comment);
  return permittedDirectives.some((directive) => body.startsWith(directive));
}

function isSuppressionWithoutReason(comment) {
  const body = readCommentBody(comment);
  return (
    suppressionDirectives.some((directive) => body.startsWith(directive)) &&
    !REASON.test(body)
  );
}

function isTripleSlashReference(comment) {
  const { type, value } = comment;
  if (type !== "Line" || !value.startsWith("/") || value.startsWith("//"))
    return false;
  const tag = "<reference";
  const afterSlash = value.slice(1).trimStart();
  return (
    afterSlash.startsWith(tag) &&
    !isWordCharacter(afterSlash.charAt(tag.length))
  );
}

function readCommentBody(comment) {
  const opener = comment.type === "Line" ? "/" : "*";
  let start = 0;
  while (comment.value[start] === opener) start += 1;
  return comment.value.slice(start).trimStart();
}

function isWordCharacter(character) {
  const code = character.charCodeAt(0);
  if (Number.isNaN(code)) return false;
  const inRange = (from, to) =>
    code >= from.charCodeAt(0) && code <= to.charCodeAt(0);
  return (
    inRange("a", "z") ||
    inRange("A", "Z") ||
    inRange("0", "9") ||
    character === "_"
  );
}
