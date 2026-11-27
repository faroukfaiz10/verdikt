import { describe, expect, it } from "vitest";

import {
  commentAnchorSchema,
  createCommentThreadInputSchema,
  editCommentInputSchema,
  openCommentCountsSchema,
  replyToCommentThreadInputSchema,
} from "./comment.contract.js";

const TASK_ID = "01890a5d-ac96-474b-bcce-b302099a8058";
const THREAD_ID = "01890a5d-ac96-774b-bcce-b302099a8058";
const COMMENT_ID = "01890a5d-ac96-774b-bcce-b302099a8059";
const ANCHOR = { unit: "block", exact: "the plan", prefix: null, suffix: null };

function anchorTakes(anchor: Record<string, unknown>): boolean {
  return commentAnchorSchema.safeParse({ ...ANCHOR, ...anchor }).success;
}

describe("commentAnchorSchema", () => {
  it("takes a quote of 1 to 1 048 576 characters", () => {
    expect(anchorTakes({ exact: "x" })).toBe(true);
    expect(anchorTakes({ exact: "x".repeat(1_048_576) })).toBe(true);
    expect(anchorTakes({ exact: "" })).toBe(false);
    expect(anchorTakes({ exact: "x".repeat(1_048_577) })).toBe(false);
  });

  it("takes a context of up to 32 characters, empty, or null when none was taken", () => {
    expect(anchorTakes({ prefix: "", suffix: "x".repeat(32) })).toBe(true);
    expect(anchorTakes({ prefix: "x".repeat(33) })).toBe(false);
    expect(anchorTakes({ suffix: undefined })).toBe(false);
  });

  it("refuses a unit or a key it does not know", () => {
    expect(anchorTakes({ unit: "paragraph" })).toBe(false);
    expect(anchorTakes({ version: 1 })).toBe(false);
  });
});

describe("createCommentThreadInputSchema", () => {
  const input = {
    id: THREAD_ID,
    taskId: TASK_ID,
    path: "docs/plan.md",
    anchor: ANCHOR,
    comment: { id: COMMENT_ID, body: "Why?" },
  };

  it("takes a thread and its first comment named by UUIDv7 ids", () => {
    expect(createCommentThreadInputSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ["a thread id that is not a UUIDv7", { id: TASK_ID }],
    [
      "a comment id that is not a UUIDv7",
      { comment: { id: TASK_ID, body: "Why?" } },
    ],
    ["a blank body", { comment: { id: COMMENT_ID, body: "  " } }],
    [
      "a body over 10 000 characters",
      { comment: { id: COMMENT_ID, body: "x".repeat(10_001) } },
    ],
    ["an empty path", { path: "" }],
  ])("refuses %s", (_case, change) => {
    expect(
      createCommentThreadInputSchema.safeParse({ ...input, ...change }).success,
    ).toBe(false);
  });
});

describe("replyToCommentThreadInputSchema", () => {
  it("trims the body of a reply", () => {
    expect(
      replyToCommentThreadInputSchema.parse({
        threadId: THREAD_ID,
        id: COMMENT_ID,
        body: "  Friday.\n",
      }).body,
    ).toBe("Friday.");
  });
});

describe("editCommentInputSchema", () => {
  it("trims the new body and refuses a blank one", () => {
    const edit = { threadId: THREAD_ID, commentId: COMMENT_ID };

    expect(
      editCommentInputSchema.parse({ ...edit, body: " Monday. " }).body,
    ).toBe("Monday.");
    expect(
      editCommentInputSchema.safeParse({ ...edit, body: "\n" }).success,
    ).toBe(false);
  });
});

describe("openCommentCountsSchema", () => {
  it("gives a document only when it has at least one open thread", () => {
    expect(
      openCommentCountsSchema.safeParse({
        counts: [{ path: "docs/plan.md", open: 1 }],
      }).success,
    ).toBe(true);
    expect(
      openCommentCountsSchema.safeParse({
        counts: [{ path: "docs/plan.md", open: 0 }],
      }).success,
    ).toBe(false);
  });
});
