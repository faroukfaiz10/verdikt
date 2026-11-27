import type { CommentAuthor } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";

import type { CommentSurface } from "~/components/app-shell/comment-surface";
import { Composer } from "~/features/comments/components/thread/composer";
import type { CommentWrites } from "~/features/comments/hooks/use-thread-card";
import {
  useCommentDraft,
  useCommentViewActions,
} from "~/hooks/use-comment-view";
import { notify } from "~/lib/notify";

type DraftComposerProps = {
  surface: CommentSurface;
  author: CommentAuthor;
  writes: CommentWrites;
};

export function DraftComposer({ surface, author, writes }: DraftComposerProps) {
  const draft = useCommentDraft(surface.key);
  const { cancel, submitDraft, refused } = useCommentViewActions();
  if (draft === null) return null;
  return (
    <Composer
      docKey={surface.key}
      author={author}
      quote={draft.anchor.exact}
      onSubmit={(body) => {
        const { key } = surface;
        submitDraft(key, (capture) =>
          writes.create(
            { anchor: capture.anchor, body, author },
            {
              onError: (error, threadId) => {
                notify(exceptionCodeOf(error) ?? "UNEXPECTED");
                refused({ key, threadId, capture, body });
              },
            },
          ),
        );
      }}
      onCancel={() => {
        cancel(surface.key);
      }}
    />
  );
}
