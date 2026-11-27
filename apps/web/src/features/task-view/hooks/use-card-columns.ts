import { useEffect, useState } from "react";

import { columnsFor } from "~/features/task-view/lib/document-rows";

export function useCardColumns(element: HTMLElement | null): number {
  const [columns, setColumns] = useState(1);

  useEffect(() => {
    if (element === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setColumns(columnsFor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element]);

  return columns;
}
