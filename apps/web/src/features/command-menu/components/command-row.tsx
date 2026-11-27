import { ShortcutHint } from "~/components/shortcut-hint";
import { StatusGlyph } from "~/components/status-glyph";
import { CommandItem, CommandShortcut } from "~/components/ui/command";
import { Kbd } from "~/components/ui/kbd";
import type { Label, MenuItem } from "~/features/command-menu/lib/sources";
import {
  type ListedSession,
  useSessionStatus,
} from "~/hooks/use-session-statuses";

type CommandRowProps = { item: MenuItem; onSelect: () => void };

type MarkedProps = { label: Label };

type RowEndProps = { end: NonNullable<MenuItem["end"]> };

type LiveStatusProps = { session: ListedSession };

export function CommandRow({ item, onSelect }: CommandRowProps) {
  const { id, icon: Icon, name, context, end, disabled, faded } = item;
  return (
    <CommandItem
      value={id}
      disabled={disabled}
      faded={faded}
      onSelect={onSelect}
    >
      <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        <Icon />
      </span>
      <span className="min-w-0 shrink truncate [&_mark]:bg-transparent [&_mark]:font-semibold [&_mark]:text-foreground">
        <Marked label={name} />
      </span>
      {context !== null && (
        <span className="min-w-0 shrink-4 truncate text-note-muted [&_mark]:bg-transparent [&_mark]:font-medium [&_mark]:text-foreground">
          <Marked label={context} />
        </span>
      )}
      {end !== null && (
        <CommandShortcut>
          <RowEnd end={end} />
        </CommandShortcut>
      )}
    </CommandItem>
  );
}

function RowEnd({ end }: RowEndProps) {
  switch (end.kind) {
    case "shortcut":
      return <ShortcutHint id={end.shortcut} />;
    case "status":
      return <LiveStatus session={end.session} />;
    case "note":
      return end.text;
    case "action":
      return (
        <span className="flex items-center gap-1.5">
          {end.text}
          <Kbd>↵</Kbd>
        </span>
      );
  }
}

function LiveStatus({ session }: LiveStatusProps) {
  return <StatusGlyph status={useSessionStatus(session)} />;
}

function Marked({ label }: MarkedProps) {
  const { text, marks } = label;
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (const [start, end] of marks) {
    if (start > from) {
      parts.push(text.slice(from, start));
    }
    parts.push(<mark key={start}>{text.slice(start, end)}</mark>);
    from = end;
  }
  parts.push(text.slice(from));
  return parts;
}
