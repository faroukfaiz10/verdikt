import { Button } from "~/components/ui/button";

export type TocEntry = {
  anchor: string;
  level: 1 | 2 | 3;
  text: string;
  file: boolean;
};

export type TableOfContents = {
  title: string;
  entries: readonly TocEntry[];
  active: string | null;
  onPick: (anchor: string | null) => void;
};

function EntryText({ entry }: { entry: TocEntry }) {
  if (!entry.file) return <span className="line-clamp-2">{entry.text}</span>;
  return (
    <span className="block truncate font-mono text-detail" title={entry.text}>
      {entry.text.slice(entry.text.lastIndexOf("/") + 1)}
    </span>
  );
}

function keepInView(current: HTMLElement | null): void {
  const scroller = current?.closest("nav")?.parentElement;
  if (current === null || scroller === null || scroller === undefined) return;
  const view = scroller.getBoundingClientRect();
  const row = current.getBoundingClientRect();
  if (row.top < view.top) scroller.scrollTop += row.top - view.top;
  else if (row.bottom > view.bottom)
    scroller.scrollTop += row.bottom - view.bottom;
}

export function OutlineList({
  title,
  entries,
  active,
  onPick,
}: TableOfContents) {
  const atTop = !entries.some((entry) => entry.anchor === active);
  return (
    <nav aria-label="Table of contents" className="flex flex-col">
      <Button
        variant="ghost-muted"
        size="inline"
        aria-current={atTop ? "location" : undefined}
        className="mb-1 w-full justify-start"
        title={title}
        onClick={() => {
          onPick(null);
        }}
      >
        <span className="w-full truncate py-1 text-left text-command font-medium whitespace-nowrap group-aria-[current=location]/button:text-foreground">
          {title}
        </span>
      </Button>
      {entries.map((entry) => {
        const current = entry.anchor === active;
        return (
          <Button
            key={entry.anchor}
            ref={current ? keepInView : undefined}
            variant="ghost-muted"
            size="inline"
            aria-current={current ? "location" : undefined}
            className="w-full justify-start"
            onClick={() => {
              onPick(entry.anchor);
            }}
          >
            <span
              data-level={entry.level}
              className="relative w-full py-1 pr-2 pl-3 text-left text-row whitespace-normal group-aria-[current=location]/button:font-medium group-aria-[current=location]/button:text-foreground data-[level=3]:pl-6"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0.75 left-0 w-[1.5px] rounded-full bg-border group-aria-[current=location]/button:bg-foreground"
              />
              <EntryText entry={entry} />
            </span>
          </Button>
        );
      })}
    </nav>
  );
}
