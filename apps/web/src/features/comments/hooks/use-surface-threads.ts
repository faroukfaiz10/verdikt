import type { CommentThread } from "@repo/sdk";

import { useCommentThreads } from "~/api/comment.queries";
import type { CommentSurface } from "~/components/app-shell/comment-surface";
import { outdatedThreads } from "~/lib/comment-threads";

type SurfaceThreads = {
  threads: readonly CommentThread[];
  outdated: readonly CommentThread[];
  outdatedIds: ReadonlySet<string>;
};

const NO_THREADS: readonly CommentThread[] = [];

export function useSurfaceThreads(surface: CommentSurface): SurfaceThreads {
  const threads = useCommentThreads(surface.taskId, surface.path);
  const outdated =
    surface.placed === null
      ? NO_THREADS
      : outdatedThreads({ threads, placed: surface.placed });
  return {
    threads,
    outdated,
    outdatedIds: new Set(outdated.map(({ id }) => id)),
  };
}
