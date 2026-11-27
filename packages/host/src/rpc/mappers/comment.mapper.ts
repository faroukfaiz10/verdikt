import { CreateCommentThreadCommand } from "@repo/core/modules/comment/commands/create-comment-thread/create-comment-thread.command";
import type { CreateCommentThreadResponseDto } from "@repo/core/modules/comment/commands/create-comment-thread/create-comment-thread.response.dto";
import { DeleteCommentCommand } from "@repo/core/modules/comment/commands/delete-comment/delete-comment.command";
import type { DeleteCommentResponseDto } from "@repo/core/modules/comment/commands/delete-comment/delete-comment.response.dto";
import { EditCommentCommand } from "@repo/core/modules/comment/commands/edit-comment/edit-comment.command";
import { ReopenCommentThreadCommand } from "@repo/core/modules/comment/commands/reopen-comment-thread/reopen-comment-thread.command";
import { ReplyToCommentThreadCommand } from "@repo/core/modules/comment/commands/reply-to-comment-thread/reply-to-comment-thread.command";
import { ResolveCommentThreadCommand } from "@repo/core/modules/comment/commands/resolve-comment-thread/resolve-comment-thread.command";
import { CountOpenCommentThreadsQuery } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.query";
import type { CountOpenCommentThreadsResponseDto } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.response.dto";
import { GetCommentAuthorQuery } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.query";
import type { GetCommentAuthorResponseDto } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.response.dto";
import { ListCommentThreadsQuery } from "@repo/core/modules/comment/queries/list-comment-threads/list-comment-threads.query";
import type { ListCommentThreadsResponseDto } from "@repo/core/modules/comment/queries/list-comment-threads/list-comment-threads.response.dto";
import type {
  CommentAuthor,
  CommentThread,
  CommentThreadList,
  CommentThreadRef,
  CountOpenCommentThreadsInput,
  CreateCommentThreadInput,
  DeleteCommentInput,
  DeletedComment,
  EditCommentInput,
  ListCommentThreadsInput,
  OpenCommentCounts,
  ReplyToCommentThreadInput,
} from "@repo/sdk";

export function toGetCommentAuthorQuery(): GetCommentAuthorQuery {
  return new GetCommentAuthorQuery();
}

export function toListCommentThreadsQuery(
  input: ListCommentThreadsInput,
): ListCommentThreadsQuery {
  return new ListCommentThreadsQuery({
    taskId: input.taskId,
    path: input.path,
  });
}

export function toCreateCommentThreadCommand(
  input: CreateCommentThreadInput,
): CreateCommentThreadCommand {
  return new CreateCommentThreadCommand({
    id: input.id,
    taskId: input.taskId,
    path: input.path,
    anchor: {
      unit: input.anchor.unit,
      exact: input.anchor.exact,
      prefix: input.anchor.prefix,
      suffix: input.anchor.suffix,
    },
    comment: { id: input.comment.id, body: input.comment.body },
  });
}

export function toReplyToCommentThreadCommand(
  input: ReplyToCommentThreadInput,
): ReplyToCommentThreadCommand {
  return new ReplyToCommentThreadCommand({
    threadId: input.threadId,
    id: input.id,
    body: input.body,
  });
}

export function toEditCommentCommand(
  input: EditCommentInput,
): EditCommentCommand {
  return new EditCommentCommand({
    threadId: input.threadId,
    commentId: input.commentId,
    body: input.body,
  });
}

export function toDeleteCommentCommand(
  input: DeleteCommentInput,
): DeleteCommentCommand {
  return new DeleteCommentCommand({
    threadId: input.threadId,
    commentId: input.commentId,
  });
}

export function toResolveCommentThreadCommand(
  input: CommentThreadRef,
): ResolveCommentThreadCommand {
  return new ResolveCommentThreadCommand({ threadId: input.threadId });
}

export function toReopenCommentThreadCommand(
  input: CommentThreadRef,
): ReopenCommentThreadCommand {
  return new ReopenCommentThreadCommand({ threadId: input.threadId });
}

export function toCountOpenCommentThreadsQuery(
  input: CountOpenCommentThreadsInput,
): CountOpenCommentThreadsQuery {
  return new CountOpenCommentThreadsQuery({ taskId: input.taskId });
}

export function toCommentAuthor(
  author: GetCommentAuthorResponseDto,
): CommentAuthor {
  return { id: author.id, name: author.name };
}

export function toCommentThreadList(
  list: ListCommentThreadsResponseDto,
): CommentThreadList {
  return { threads: list.threads.map((thread) => toCommentThread(thread)) };
}

export function toCommentThread(
  thread: CreateCommentThreadResponseDto,
): CommentThread {
  return {
    id: thread.id,
    taskId: thread.taskId,
    path: thread.path,
    anchor: {
      unit: thread.anchor.unit,
      exact: thread.anchor.exact,
      prefix: thread.anchor.prefix,
      suffix: thread.anchor.suffix,
    },
    createdAt: thread.createdAt.toISOString(),
    resolvedAt: thread.resolvedAt?.toISOString() ?? null,
    comments: thread.comments.map((comment) => ({
      id: comment.id,
      author: { id: comment.author.id, name: comment.author.name },
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      editedAt: comment.editedAt?.toISOString() ?? null,
      deleted: comment.deleted,
    })),
  };
}

export function toDeletedComment(
  deleted: DeleteCommentResponseDto,
): DeletedComment {
  return {
    thread: deleted.thread === null ? null : toCommentThread(deleted.thread),
  };
}

export function toOpenCommentCounts(
  counts: CountOpenCommentThreadsResponseDto,
): OpenCommentCounts {
  return {
    counts: counts.counts.map((count) => ({
      path: count.path,
      open: count.open,
    })),
  };
}
