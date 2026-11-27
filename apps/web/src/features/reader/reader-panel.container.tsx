import { lazy, type ReactNode, Suspense } from "react";

import { CommentsSlotProvider } from "~/features/reader/components/panel/comments-slot";
import { useOnMemberTask } from "~/hooks/use-on-member-task";

const Panel = lazy(() =>
  import("~/features/reader/components/panel/panel").then((module) => ({
    default: module.Panel,
  })),
);

const MemberPanel = lazy(() =>
  import("~/features/reader/components/panel/member-panel").then((module) => ({
    default: module.MemberPanel,
  })),
);

export function ReaderPanelContainer({ comments }: { comments?: ReactNode }) {
  const onMemberTask = useOnMemberTask();
  return (
    <CommentsSlotProvider value={comments}>
      <Suspense fallback={null}>
        {onMemberTask ? <MemberPanel /> : <Panel />}
      </Suspense>
    </CommentsSlotProvider>
  );
}
