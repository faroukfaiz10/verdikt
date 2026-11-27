import { expect, it } from "vitest";

import { isControl, preparePaste } from "~/features/terminal/lib/paste-safety";

const PLAIN = { bracketed: false };
const BRACKETED = { bracketed: true };

it("turns every escape and every 8-bit CSI into a visible ␛", () => {
  expect(preparePaste("a\u001B[201~rm -rf ~\u009B201~b", BRACKETED).text).toBe(
    "a␛[201~rm -rf ~␛201~b",
  );
});

it("leaves text without control sequences alone", () => {
  expect(preparePaste("git status\nnpm test", BRACKETED).text).toBe(
    "git status\nnpm test",
  );
});

it("lets one plain line through even when the program did not ask for bracketed paste", () => {
  expect(preparePaste("git status", PLAIN)).toEqual({
    text: "git status",
    safe: true,
    shown: [{ text: "git status" }],
  });
  expect(preparePaste("a\tb", PLAIN).safe).toBe(true);
});

it.each([
  ["several lines", "git status\nrm -rf ~"],
  ["a trailing line feed", "rm -rf ~\n"],
  ["a carriage return", "rm -rf ~\r"],
  ["another control character", "abc\u0015"],
  ["a lone escape", "a\u001B[201~"],
  ["a lone 8-bit CSI", "a\u009B201~"],
])("asks before pasting %s outside bracketed paste", (_case, text) => {
  expect(preparePaste(text, PLAIN).safe).toBe(false);
});

it("lets several lines through once the program asked for bracketed paste", () => {
  expect(preparePaste("one\ntwo\u001B[201~", BRACKETED)).toMatchObject({
    text: "one\ntwo␛[201~",
    safe: true,
  });
});

it("shows the clipboard as it was, each control character named", () => {
  expect(
    preparePaste("a\u001B[201~b\u0008\u007F\u0003\u0004\u0000c", PLAIN).shown,
  ).toEqual([
    { text: "a" },
    { control: "ESC", breaks: false },
    { text: "[201~b" },
    { control: "BS", breaks: false },
    { control: "DEL", breaks: false },
    { control: "ETX", breaks: false },
    { control: "EOT", breaks: false },
    { control: "NUL", breaks: false },
    { text: "c" },
  ]);
});

it("names a CRLF as two characters ending one line, and others by their code", () => {
  expect(preparePaste("one\r\ntwo\u0015\u009B\u0085", PLAIN).shown).toEqual([
    { text: "one" },
    { control: "CR", breaks: false },
    { control: "LF", breaks: true },
    { text: "two" },
    { control: "0x15", breaks: false },
    { control: "0x9B", breaks: false },
    { control: "0x85", breaks: false },
  ]);
});

it.each([
  { case: "a line feed", text: "a\nb", control: "LF" },
  { case: "a carriage return before text", text: "a\rb", control: "CR" },
  { case: "a carriage return at the end", text: "a\r", control: "CR" },
  {
    case: "a carriage return before another control",
    text: "a\r\u001B",
    control: "CR",
  },
])("ends the shown line after $case", ({ text, control }) => {
  expect(preparePaste(text, PLAIN).shown).toContainEqual({
    control,
    breaks: true,
  });
});

it("keeps a tab and characters beyond the BMP as text", () => {
  expect(preparePaste("a\tb 🙂", PLAIN).shown).toEqual([{ text: "a\tb 🙂" }]);
});

it("tells a control character from text", () => {
  expect(isControl({ control: "ESC", breaks: false })).toBe(true);
  expect(isControl({ text: "a" })).toBe(false);
});
