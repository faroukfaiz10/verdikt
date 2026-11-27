import { fenceLineOf } from "~/features/reader/lib/mermaid/source-lines";

export type FailureReason = "syntax" | "loads-url" | "too-large" | "not-loaded";

export type FaultDetail =
  | { kind: "unexpected"; text: string }
  | { kind: "ends-early" }
  | { kind: "line-ends-early" }
  | { kind: "unrecognised" }
  | { kind: "empty" }
  | { kind: "unknown-type"; type: string }
  | { kind: "said"; text: string };

export type Failure = {
  status: "failed";
  reason: FailureReason;
  line: number | null;
  detail: FaultDetail | null;
};

type FaultSpot = { line: number | null; detail: FaultDetail | null };

const CITED = 24;
const MESSAGE = 120;
const ENDS = new Set<unknown>(["EOF", 1, "EOF_IN_STRUCT"]);
const LANGIUM = /^Parsing failed:\s*/;
const LANGIUM_ERROR =
  /(?:Parse|Lexer) error on line (\d+), column \d+:\s*(.*?)(?=\s+(?:Parse|Lexer) error on line|$)/s;
const LANGIUM_OFFSET = /\s+at offset: \d+.*$/s;
const UNEXPECTED_CHARACTER = /^unexpected character: ->(.+)<-$/s;
const UNKNOWN =
  /No diagram type detected matching given configuration for text:\s*([\s\S]*)$/;
const MERMAID_PLACE = /^(?:Parse|Lexical|Lexer) error on line \d+/;
const NOWHERE: FaultSpot = { line: null, detail: null };

export function failure(
  reason: FailureReason,
  line: number | null = null,
): Failure {
  return { status: "failed", reason, line, detail: null };
}

function cut(text: string, most: number): string {
  return text.length > most ? `${text.slice(0, most)}…` : text;
}

function propertyOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;
}

function numberOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function errorText(error: unknown): string {
  const message = propertyOf(error, "message");
  return typeof message === "string" ? message : "";
}

function unexpected(text: string): FaultDetail {
  return { kind: "unexpected", text: cut(text, CITED) };
}

function fromJison(hash: object): FaultSpot | null {
  const loc = propertyOf(hash, "loc");
  const text = propertyOf(hash, "text");
  const token = propertyOf(hash, "token");
  if (loc === undefined) {
    const line = numberOf(propertyOf(hash, "line"));
    if (token !== null || line === null) return null;
    return { line: line + 1, detail: { kind: "unrecognised" } };
  }
  const line = numberOf(propertyOf(loc, "first_line"));
  if (typeof text !== "string" || ENDS.has(token) || text === "") {
    return { line, detail: { kind: "ends-early" } };
  }
  if (text.trim() === "") {
    return { line, detail: { kind: "line-ends-early" } };
  }
  return { line, detail: unexpected(text) };
}

function langiumDetail(first: string): FaultDetail {
  const shown = first.replace(LANGIUM_OFFSET, "").trim();
  const character = UNEXPECTED_CHARACTER.exec(shown);
  return character === null
    ? { kind: "said", text: cut(shown, MESSAGE) }
    : unexpected(character[1] ?? "");
}

function fromLangium(message: string): FaultSpot | null {
  if (!LANGIUM.test(message)) return null;
  const first = LANGIUM_ERROR.exec(message.replace(LANGIUM, ""));
  if (first === null) return null;
  return {
    line: Number(first[1]),
    detail: langiumDetail(first[2] ?? ""),
  };
}

function fromUnknownType(message: string): FaultSpot | null {
  const unknown = UNKNOWN.exec(message);
  if (unknown === null) return null;
  const type = (unknown[1] ?? "").trim().split(/\s+/)[0] ?? "";
  return {
    line: null,
    detail: type === "" ? { kind: "empty" } : { kind: "unknown-type", type },
  };
}

function fromAnything(error: unknown): FaultSpot {
  if (
    !(error instanceof Error) ||
    Object.getPrototypeOf(error) !== Error.prototype
  ) {
    return NOWHERE;
  }
  const first = error.message.split("\n")[0]?.trim() ?? "";
  if (first === "" || MERMAID_PLACE.test(first)) return NOWHERE;
  return { line: null, detail: { kind: "said", text: cut(first, MESSAGE) } };
}

function locate(error: unknown): FaultSpot {
  const hash = propertyOf(error, "hash");
  const message = errorText(error);
  return (
    (typeof hash === "object" && hash !== null ? fromJison(hash) : null) ??
    fromLangium(message) ??
    fromUnknownType(message) ??
    fromAnything(error)
  );
}

export function failureOf(error: unknown, source: string): Failure {
  const { line, detail } = locate(error);
  return {
    ...failure("syntax", line === null ? null : fenceLineOf(source, line)),
    detail,
  };
}
