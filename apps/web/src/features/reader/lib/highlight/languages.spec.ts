import { isSupportedLanguage } from "@pierre/highlights";
import { describe, expect, it } from "vitest";

import {
  languageNamed,
  languageOf,
} from "~/features/reader/lib/highlight/languages";

const NAMES = [
  "ts",
  "tsx",
  "js",
  "jsx",
  "sh",
  "yml",
  "md",
  "mermaid",
  "http",
  "diff",
  "json",
  "toml",
  "dockerfile",
  "py",
  "rs",
  "go",
  "rb",
  "sql",
  "lua",
  "html",
  "css",
  "java",
  "swift",
  "kotlin",
  "c",
  "cpp",
  "php",
  "xml",
  "graphql",
  "dotenv",
];

describe("languageNamed", () => {
  it.each([
    ["ts", "typescript"],
    ["TypeScript", "typescript"],
    ["tsx", "tsx"],
    ["js", "javascript"],
    ["sh", "bash"],
    ["zsh", "bash"],
    ["yml", "yaml"],
    ["md", "markdown"],
    ["markdown", "markdown"],
    ["mermaid", "mermaid"],
    ["http", "http"],
    ["diff", "diff"],
    ["json", "json"],
    ["toml", "toml"],
    ["dockerfile", "dockerfile"],
    ["py", "python"],
    ["rs", "rust"],
    ["sql", "sql"],
    ["lua", "lua"],
    ["html", "html"],
  ])("reads the fence or extension %s as %s", (name, language) => {
    expect(languageNamed(name)).toBe(language);
  });

  it.each(["", "text", "txt", "plain", "brainfuck", "constructor"])(
    "leaves %s as plain text",
    (name) => {
      expect(languageNamed(name)).toBeNull();
    },
  );

  it("names only languages the engine knows", () => {
    const languages = NAMES.flatMap((name) => languageNamed(name) ?? []);
    expect(languages.length).toBeGreaterThan(20);
    for (const language of languages) {
      expect({ language, supported: isSupportedLanguage(language) }).toEqual({
        language,
        supported: true,
      });
    }
  });
});

describe("languageOf", () => {
  it.each([
    ["src/api/public/router.ts", "typescript"],
    ["router.test.tsx", "tsx"],
    ["package.json", "json"],
    ["docs/plan.md", "markdown"],
    ["scripts/setup.sh", "bash"],
    [".github/workflows/ci.yml", "yaml"],
    ["Dockerfile", "dockerfile"],
    ["deploy/Containerfile", "dockerfile"],
    ["Makefile", "makefile"],
    [".env", "dotenv"],
    [".env.local", "dotenv"],
    ["CODEOWNERS", "codeowners"],
  ])("reads %s as %s", (name, language) => {
    expect(languageOf(name)).toBe(language);
  });

  it.each([
    "LICENSE",
    "notes.txt",
    "image.png",
    "archive.tar.gz",
    "README",
    "constructor",
  ])("leaves %s as plain text", (name) => {
    expect(languageOf(name)).toBeNull();
  });
});
