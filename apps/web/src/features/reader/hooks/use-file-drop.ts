import { useState } from "react";

type DropZone = {
  onDragEnter: (event: React.DragEvent) => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: (event: React.DragEvent) => void;
  onDrop: (event: React.DragEvent) => void;
};

type FileDrop = { over: boolean; zone: Partial<DropZone> };

function carriesFiles(event: React.DragEvent): boolean {
  return event.dataTransfer.types.includes("Files");
}

export function useFileDrop(
  onDropFiles: ((files: readonly File[]) => void) | undefined,
): FileDrop {
  const [over, setOver] = useState(false);
  if (onDropFiles === undefined) return { over: false, zone: {} };
  const onDragOver = (event: React.DragEvent): void => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setOver(true);
  };
  return {
    over,
    zone: {
      onDragEnter: onDragOver,
      onDragOver,
      onDragLeave: (event) => {
        const to = event.relatedTarget;
        if (!(to instanceof Node && event.currentTarget.contains(to))) {
          setOver(false);
        }
      },
      onDrop: (event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setOver(false);
        onDropFiles([...event.dataTransfer.files]);
      },
    },
  };
}
