import { PasteAllButton } from "~/features/comments/components/menu/paste-all-button";

type ColumnHeaderProps = {
  count: number;
  onPasteAll: () => void;
};

export function ColumnHeader({ count, onPasteAll }: ColumnHeaderProps) {
  return (
    <div className="sticky top-0 z-10 flex h-10 shrink-0 items-center gap-1.5 bg-background pr-3 pl-1">
      <span className="text-note-muted font-medium">Comments</span>
      <span className="text-note-muted tabular-nums">{count}</span>
      {count > 0 ? <PasteAllButton onPasteAll={onPasteAll} /> : null}
    </div>
  );
}
