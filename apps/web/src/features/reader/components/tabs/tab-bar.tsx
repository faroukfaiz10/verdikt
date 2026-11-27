import { useLayoutEffect, useRef } from "react";

import {
  TabStrip,
  TabStripDragChip,
  TabStripDropBar,
} from "~/components/ui/tab-strip";
import { Tab, type TabGestures } from "~/features/reader/components/tabs/tab";
import { type TabDrag, useTabDrag } from "~/features/reader/hooks/use-tab-drag";
import { fileName } from "~/features/reader/lib/file-path";

type TabBarProps = TabGestures & {
  tabs: readonly string[];
  doc: string | null;
  onMove: (path: string, index: number) => void;
};

function bringShownTabIntoView(strip: HTMLElement | null): void {
  const tab = strip?.querySelector("[data-shown]") ?? null;
  if (strip === null || tab === null) return;
  const bar = strip.getBoundingClientRect();
  const shown = tab.getBoundingClientRect();
  if (shown.left < bar.left) {
    strip.scrollLeft -= bar.left - shown.left;
  } else if (shown.right > bar.right) {
    strip.scrollLeft += shown.right - bar.right;
  }
}

function LiftedTab({ drag }: { drag: TabDrag }) {
  const { dragging, pointer, bar } = drag;
  if (dragging === null || pointer === null) return null;
  return (
    <>
      {bar !== null && (
        <TabStripDropBar
          style={{
            "--drop-left": `${bar.left}px`,
            "--drop-top": `${bar.top}px`,
            "--drop-height": `${bar.height}px`,
          }}
        />
      )}
      <TabStripDragChip
        dropping={bar !== null}
        style={{ "--drag-x": `${pointer.x}px`, "--drag-y": `${pointer.y}px` }}
      >
        <span className="truncate">{fileName(dragging)}</span>
      </TabStripDragChip>
    </>
  );
}

export function TabBar({
  tabs,
  doc,
  onClose,
  onMove,
  onOpenFullPage,
}: TabBarProps) {
  const strip = useRef<HTMLDivElement>(null);
  const drag = useTabDrag({ strip, paths: tabs, onMove });
  useLayoutEffect(() => {
    if (doc !== null) bringShownTabIntoView(strip.current);
  }, [doc]);
  return (
    <>
      <TabStrip ref={strip} aria-label="Open files" className="flex-initial">
        {tabs.map((path) => (
          <Tab
            key={path}
            path={path}
            shown={path === doc}
            lifted={path === drag.dragging}
            onPointerDown={drag.tabProps(path).onPointerDown}
            onClose={onClose}
            onOpenFullPage={onOpenFullPage}
          />
        ))}
      </TabStrip>
      <LiftedTab drag={drag} />
    </>
  );
}
