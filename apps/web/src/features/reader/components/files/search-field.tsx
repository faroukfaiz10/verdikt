import { Search } from "lucide-react";

import { InputGroup, InputGroupInput } from "~/components/ui/input-group";
import { formatCount } from "~/lib/count";

type SearchFieldProps = {
  listId: string;
  expanded: boolean;
  activeId: string | null;
  query: string;
  found: number | null;
  onChange: (query: string) => void;
  onKeyDown: (event: React.KeyboardEvent) => void;
  onFocus: () => void;
};

export function SearchField({
  listId,
  expanded,
  activeId,
  query,
  found,
  onChange,
  onKeyDown,
  onFocus,
}: SearchFieldProps) {
  return (
    <div className="shrink-0 px-2 pt-2">
      <InputGroup variant="search">
        <Search
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <InputGroupInput
          role="combobox"
          aria-label="Search files"
          aria-controls={listId}
          aria-expanded={expanded}
          aria-autocomplete="list"
          aria-activedescendant={activeId ?? undefined}
          placeholder="Search files by name"
          spellCheck={false}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
        />
        {found !== null && (
          <span className="shrink-0 text-chip text-muted-foreground tabular-nums">
            {formatCount(found)}
          </span>
        )}
      </InputGroup>
    </div>
  );
}
