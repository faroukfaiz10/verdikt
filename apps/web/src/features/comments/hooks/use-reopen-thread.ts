import type { CommentThread } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";

import type { CommentSurface } from "~/components/app-shell/comment-surface";
import type { CommentWrites } from "~/features/comments/hooks/use-thread-card";
import { useCommentViewActions } from "~/hooks/use-comment-view";
import { notify } from "~/lib/notify";

export function useReopenThread({
  surface,
  writes,
  onReopened,
}: {
  surface: CommentSurface;
  writes: CommentWrites;
  onReopened?: () => void;
}): (thread: CommentThread) => void {
  const { select } = useCommentViewActions();
  return (thread) => {
    writes.reopen(
      { threadId: thread.id },
      {
        onError: (error) => {
          notify(exceptionCodeOf(error) ?? "UNEXPECTED");
        },
        onSuccess: () => {
          select(surface.key, thread.id);
          onReopened?.();
        },
      },
    );
  };
}
