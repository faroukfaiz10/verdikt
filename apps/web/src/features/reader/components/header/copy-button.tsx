import { Link2 } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemDescription,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import type { CopyChoice } from "~/hooks/use-document-copy";

const SHOWN_FROM = "hidden @min-[430px]:flex";

const MENU_LABEL = "Copy link or path";

function ChoiceButton({ choice }: { choice: CopyChoice }) {
  const { label, disabledReason } = choice;
  const Icon = choice.icon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-muted"
          size="icon-sm"
          className={SHOWN_FROM}
          aria-label={label}
          aria-disabled={disabledReason === null ? undefined : true}
          onClick={() => {
            void choice.copy();
          }}
        >
          <Icon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{disabledReason?.text ?? label}</TooltipContent>
    </Tooltip>
  );
}

function ChoiceItem({ choice }: { choice: CopyChoice }) {
  const { label, disabledReason } = choice;
  const Icon = choice.icon;
  return (
    <DropdownMenuItem
      variant="choice"
      aria-disabled={disabledReason === null ? undefined : true}
      onSelect={(event) => {
        if (disabledReason !== null) {
          event.preventDefault();
          return;
        }
        void choice.copy();
      }}
    >
      <Icon aria-hidden="true" className="mt-0.5" />
      <span className="flex min-w-0 flex-col">
        {label}
        {disabledReason === null ? null : (
          <DropdownMenuItemDescription>
            {disabledReason.text}
          </DropdownMenuItemDescription>
        )}
      </span>
    </DropdownMenuItem>
  );
}

function CopyMenu({ choices }: { choices: readonly CopyChoice[] }) {
  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost-muted"
              size="icon-sm"
              className={SHOWN_FROM}
              aria-label={MENU_LABEL}
            >
              <Link2 aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{MENU_LABEL}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-72">
        {choices.map((choice) => (
          <ChoiceItem key={choice.kind} choice={choice} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CopyButton({ choices }: { choices: readonly CopyChoice[] }) {
  const [only] = choices;
  if (only === undefined) {
    return null;
  }
  return choices.length === 1 ? (
    <ChoiceButton choice={only} />
  ) : (
    <CopyMenu choices={choices} />
  );
}
