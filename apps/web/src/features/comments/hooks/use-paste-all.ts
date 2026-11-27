import type { CommentSurface } from "~/components/app-shell/comment-surface";
import { useSurfaceThreads } from "~/features/comments/hooks/use-surface-threads";
import { usePasteRequestActions } from "~/hooks/use-paste-request";

export function usePasteAll(surface: CommentSurface): () => void {
  const { threads, outdatedIds } = useSurfaceThreads(surface);
  const paste = usePasteRequestActions();
  return () => {
    paste.open({
      taskId: surface.taskId,
      owner: surface.owner,
      path: surface.path,
      threads,
      outdated: outdatedIds,
      all: true,
    });
  };
}
