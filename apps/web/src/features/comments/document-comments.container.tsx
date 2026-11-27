import { lazy, Suspense } from "react";

const DocumentComments = lazy(() =>
  import("~/features/comments/components/thread/document-comments").then(
    (module) => ({ default: module.DocumentComments }),
  ),
);

export function DocumentCommentsContainer() {
  return (
    <Suspense fallback={null}>
      <DocumentComments />
    </Suspense>
  );
}
