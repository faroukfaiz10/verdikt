import { oc } from "@orpc/contract";
import { z } from "zod";

export const commentAnchorUnitSchema = z.enum([
  "block",
  "list-item",
  "table-cell",
  "code",
  "change",
]);

export const commentAnchorSchema = z.strictObject({
  unit: commentAnchorUnitSchema,
  exact: z.string().min(1).max(1_048_576),
  prefix: z.string().max(32).nullable(),
  suffix: z.string().max(32).nullable(),
});

export const commentAuthorSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
});

export const commentSchema = z.strictObject({
  id: z.uuid(),
  author: commentAuthorSchema,
  body: z.string(),
  createdAt: z.iso.datetime(),
  editedAt: z.iso.datetime().nullable(),
  deleted: z.boolean(),
});

export const commentThreadSchema = z.strictObject({
  id: z.uuid(),
  taskId: z.uuid(),
  path: z.string(),
  anchor: commentAnchorSchema,
  createdAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable(),
  comments: z.array(commentSchema),
});

export const commentThreadListSchema = z.strictObject({
  threads: z.array(commentThreadSchema),
});

export const listCommentThreadsInputSchema = z.object({
  taskId: z.uuid(),
  path: z.string().min(1).max(1024),
});

export const commentBodySchema = z.string().trim().min(1).max(10_000);

export const createCommentThreadInputSchema = z.object({
  id: z.uuidv7(),
  taskId: z.uuid(),
  path: z.string().min(1).max(1024),
  anchor: commentAnchorSchema,
  comment: z.object({
    id: z.uuidv7(),
    body: commentBodySchema,
  }),
});

export const replyToCommentThreadInputSchema = z.object({
  threadId: z.uuid(),
  id: z.uuidv7(),
  body: commentBodySchema,
});

export const editCommentInputSchema = z.object({
  threadId: z.uuid(),
  commentId: z.uuid(),
  body: commentBodySchema,
});

export const deleteCommentInputSchema = z.object({
  threadId: z.uuid(),
  commentId: z.uuid(),
});

export const commentThreadRefSchema = z.object({
  threadId: z.uuid(),
});

export const deletedCommentSchema = z.strictObject({
  thread: commentThreadSchema.nullable(),
});

export const countOpenCommentThreadsInputSchema = z.object({
  taskId: z.uuid(),
});

export const openCommentCountsSchema = z.strictObject({
  counts: z.array(
    z.strictObject({ path: z.string(), open: z.number().int().min(1) }),
  ),
});

export const commentContract = {
  author: oc.output(commentAuthorSchema),
  listThreads: oc
    .input(listCommentThreadsInputSchema)
    .output(commentThreadListSchema),
  createThread: oc
    .input(createCommentThreadInputSchema)
    .output(commentThreadSchema),
  reply: oc.input(replyToCommentThreadInputSchema).output(commentThreadSchema),
  edit: oc.input(editCommentInputSchema).output(commentThreadSchema),
  delete: oc.input(deleteCommentInputSchema).output(deletedCommentSchema),
  resolve: oc.input(commentThreadRefSchema).output(commentThreadSchema),
  reopen: oc.input(commentThreadRefSchema).output(commentThreadSchema),
  countOpen: oc
    .input(countOpenCommentThreadsInputSchema)
    .output(openCommentCountsSchema),
};

export type CommentAnchorUnit = z.infer<typeof commentAnchorUnitSchema>;
export type CommentAnchor = z.infer<typeof commentAnchorSchema>;
export type CommentAuthor = z.infer<typeof commentAuthorSchema>;
export type Comment = z.infer<typeof commentSchema>;
export type CommentThread = z.infer<typeof commentThreadSchema>;
export type CommentThreadList = z.infer<typeof commentThreadListSchema>;
export type ListCommentThreadsInput = z.infer<
  typeof listCommentThreadsInputSchema
>;
export type CreateCommentThreadInput = z.infer<
  typeof createCommentThreadInputSchema
>;
export type ReplyToCommentThreadInput = z.infer<
  typeof replyToCommentThreadInputSchema
>;
export type EditCommentInput = z.infer<typeof editCommentInputSchema>;
export type DeleteCommentInput = z.infer<typeof deleteCommentInputSchema>;
export type CommentThreadRef = z.infer<typeof commentThreadRefSchema>;
export type DeletedComment = z.infer<typeof deletedCommentSchema>;
export type CountOpenCommentThreadsInput = z.infer<
  typeof countOpenCommentThreadsInputSchema
>;
export type OpenCommentCounts = z.infer<typeof openCommentCountsSchema>;
