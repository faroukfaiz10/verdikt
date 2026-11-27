import { useSyncMode } from "~/api/sync.queries";
import { HeaderPortal } from "~/components/app-shell/header-slot";
import { NotFound } from "~/components/app-shell/not-found";
import { HeaderTitle } from "~/components/app-shell/page";
import { SharingPaused } from "~/components/sharing-paused";
import { useFollowBoard } from "~/features/board/api/board.queries";
import { BoardColumns } from "~/features/board/components/board-columns";
import { useSharingPause } from "~/hooks/use-sharing-pause";

export function BoardContainer() {
  const syncMode = useSyncMode();
  const pause = useSharingPause();
  const organisation = syncMode.data?.mode === "organisation";
  useFollowBoard(organisation && pause === null);

  if (syncMode.data === undefined) {
    return null;
  }
  if (!organisation) {
    return <NotFound />;
  }
  return (
    <main
      aria-label="Board"
      className="flex h-full min-w-0 flex-1 flex-col bg-background"
    >
      <HeaderPortal slot="title">
        <HeaderTitle tone="current">Board</HeaderTitle>
      </HeaderPortal>
      {pause === null ? (
        <BoardColumns />
      ) : (
        <SharingPaused title="Board is paused" pause={pause} place="page" />
      )}
    </main>
  );
}
