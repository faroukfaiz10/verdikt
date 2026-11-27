import { frontmatterOf } from "@repo/core/libs/frontmatter/frontmatter";
import { describe, expect, it } from "vitest";

function fieldsOf(text: string): Record<string, string> {
  return Object.fromEntries(frontmatterOf(text).fields);
}

describe("frontmatterOf", () => {
  it("reads plain values and gives the body after the closing line", () => {
    const read = frontmatterOf(
      "---\nname: create-plan\ndescription: Write a plan: phases, checks\n---\n# Plan\n\nBody.\n",
    );

    expect(Object.fromEntries(read.fields)).toEqual({
      name: "create-plan",
      description: "Write a plan: phases, checks",
    });
    expect(read.body).toBe("# Plan\n\nBody.\n");
  });

  it("reads single-quoted and double-quoted values, with their escapes", () => {
    expect(
      fieldsOf(
        "---\nname: 'it''s'\ndescription: \"Say \\\"hi\\\"\\nthen go\"\n---\n",
      ),
    ).toEqual({ name: "it's", description: 'Say "hi"\nthen go' });
  });

  it("drops a comment after a plain value, and keeps a # inside a word", () => {
    expect(fieldsOf("---\nname: c#-tools # a comment\n---\n")).toEqual({
      name: "c#-tools",
    });
  });

  it("reads a literal block, keeping its line breaks and one final one", () => {
    expect(
      fieldsOf(
        "---\ndescription: |\n  First line\n    indented\n\n  Last\nname: x\n---\n",
      ),
    ).toEqual({ description: "First line\n  indented\n\nLast\n", name: "x" });
  });

  it("reads a folded block, joining its lines with spaces", () => {
    expect(
      fieldsOf("---\ndescription: >\n  One\n  two\n\n  three\n---\n"),
    ).toEqual({ description: "One two\nthree\n" });
  });

  it("strips or keeps the final line breaks of a block by its - or + sign", () => {
    expect(fieldsOf("---\na: |-\n  kept\n\nb: >+\n  kept\n\n---\n")).toEqual({
      a: "kept",
      b: "kept\n\n",
    });
  });

  it("folds a plain value that goes on over indented lines", () => {
    expect(
      fieldsOf(
        "---\ndescription: Reviews a branch\n  along three axes.\n---\n",
      ),
    ).toEqual({ description: "Reviews a branch along three axes." });
  });

  it("reads Windows line endings", () => {
    expect(fieldsOf("---\r\nname: tdd\r\n---\r\nBody\r\n")).toEqual({
      name: "tdd",
    });
  });

  it("finds no fields in a file that does not open with ---", () => {
    const read = frontmatterOf("# Title\n---\nname: x\n---\n");

    expect(read.fields.size).toBe(0);
    expect(read.body).toBe("# Title\n---\nname: x\n---\n");
  });

  it("finds no fields when the frontmatter never closes", () => {
    const read = frontmatterOf("---\nname: x\n");

    expect(read.fields.size).toBe(0);
    expect(read.body).toBe("---\nname: x\n");
  });

  it("leaves out a field it cannot read, and keeps the others", () => {
    expect(
      fieldsOf(
        '---\nallowed-tools:\n  - Read\n  - Bash\nmeta: { a: 1 }\nlist: [a, b]\nquoted: "never closed\nname: tdd\n---\n',
      ),
    ).toEqual({ name: "tdd" });
  });

  it("leaves out a field with no value, and keeps a quoted empty one", () => {
    expect(fieldsOf("---\nname:\ndescription: ''\n---\n")).toEqual({
      description: "",
    });
  });

  it("leaves out a double-quoted value with an escape YAML does not have", () => {
    expect(fieldsOf('---\nname: "a\\qb"\ndescription: ok\n---\n')).toEqual({
      description: "ok",
    });
  });

  it("leaves out an anchor, an alias or a tagged value", () => {
    expect(
      fieldsOf("---\na: &x one\nb: *x\nc: !!str two\nname: tdd\n---\n"),
    ).toEqual({ name: "tdd" });
  });
});
