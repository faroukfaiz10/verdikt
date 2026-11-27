import { useCommentThreads } from "~/api/comment.queries";
import { CommentsButton } from "~/features/reader/components/header/comments-button";

type HeaderCommentsProps = {
  taskId: string;
  path: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHost: (host: HTMLElement | null) => void;
};

export function HeaderComments({ taskId, path, ...menu }: HeaderCommentsProps) {
  const count = useCommentThreads(taskId, path).length;
  return <CommentsButton count={count} {...menu} />;
}
