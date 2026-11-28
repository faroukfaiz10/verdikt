import type { ReactNode } from "react";

import { CommentsSlotProvider } from "~/features/reader/components/panel/comments-slot";
import type { MemberPanel } from "~/features/reader/components/panel/member-panel";
import type { Panel } from "~/features/reader/components/panel/panel";
import { useOnMemberTask } from "~/hooks/use-on-member-task";
import { loadedCode, useLoadedCode } from "~/lib/loaded-code";

function ownPanel(module: { Panel: typeof Panel }): ReactNode {
  return <module.Panel />;
}

function memberPanel(module: { MemberPanel: typeof MemberPanel }): ReactNode {
  return <module.MemberPanel />;
}

const OWN_PANEL = loadedCode(
  () => import("~/features/reader/components/panel/panel").then(ownPanel),
  "reader",
);

const MEMBER_PANEL = loadedCode(
  () =>
    import("~/features/reader/components/panel/member-panel").then(memberPanel),
  "reader",
);

export function ReaderPanelContainer({ comments }: { comments?: ReactNode }) {
  const onMemberTask = useOnMemberTask();
  const panel = useLoadedCode(onMemberTask ? MEMBER_PANEL : OWN_PANEL);
  return <CommentsSlotProvider value={comments}>{panel}</CommentsSlotProvider>;
}
