import { loadedCode, useLoadedCode } from "~/lib/loaded-code";

const DOCUMENT_COMMENTS = loadedCode(
  () => import("~/features/comments/components/thread/document-comments"),
  "comments",
);

export function DocumentCommentsContainer() {
  const loaded = useLoadedCode(DOCUMENT_COMMENTS);
  return loaded === null ? null : <loaded.DocumentComments />;
}
