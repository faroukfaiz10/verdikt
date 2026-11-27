import { Link } from "@tanstack/react-router";
import { Check, LoaderCircle, X } from "lucide-react";

import type { ClaudeCodeLookup } from "~/api/claude-code.queries";
import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { InstallCommand } from "~/features/first-launch/components/install-command";
import { MESSAGES } from "~/lib/messages";

type FirstLaunchCardProps = {
  lookup: ClaudeCodeLookup;
  onCheckAgain: () => void;
  onCopied: () => void;
  onEnter: () => void;
};

type StatusRowProps = {
  mark: React.ReactNode;
  title: string;
  detail: React.ReactNode;
};

function StatusRow({ mark, title, detail }: StatusRowProps) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex size-5 shrink-0 items-center justify-center">
        {mark}
      </span>
      <div className="min-w-0 flex-1">
        <div role="status" className="text-item-title">
          {title}
        </div>
        <div className="mt-0.5 truncate text-item-detail-muted">{detail}</div>
      </div>
    </div>
  );
}

function statusRow(lookup: ClaudeCodeLookup) {
  switch (lookup.status) {
    case "checking":
    case "failed": {
      return (
        <StatusRow
          mark={
            <LoaderCircle
              aria-hidden="true"
              className="size-4 animate-spin text-muted-foreground motion-reduce:animate-pulse!"
            />
          }
          title={MESSAGES["CLAUDE_CODE.LOOKING"].text}
          detail={MESSAGES["CLAUDE_CODE.LOOKING"].detail}
        />
      );
    }
    case "found": {
      const { path, version } = lookup.installation;
      return (
        <StatusRow
          mark={
            <span className="flex size-4.5 items-center justify-center rounded-full bg-success text-background">
              <Check aria-hidden="true" className="size-3" strokeWidth={3} />
            </span>
          }
          title={version === null ? "Claude Code" : `Claude Code ${version}`}
          detail={<span className="font-mono text-command">{path}</span>}
        />
      );
    }
    case "missing": {
      return (
        <StatusRow
          mark={
            <span className="flex size-4.5 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <X aria-hidden="true" className="size-3" strokeWidth={3} />
            </span>
          }
          title={MESSAGES["CLAUDE_CODE.NOT_INSTALLED"].text}
          detail={MESSAGES["CLAUDE_CODE.NOT_INSTALLED"].detail}
        />
      );
    }
  }
}

function Exits({
  lookup,
  onCheckAgain,
  onEnter,
}: Pick<FirstLaunchCardProps, "lookup" | "onCheckAgain" | "onEnter">) {
  switch (lookup.status) {
    case "found": {
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="sm" asChild>
              <Link to="/" onClick={onEnter}>
                Open Verdikt
                <ShortcutHint id="confirm" tone="on-primary" className="ml-1" />
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <span>Open Verdikt</span>
            <ShortcutHint id="confirm" />
          </TooltipContent>
        </Tooltip>
      );
    }
    case "checking":
    case "failed": {
      return (
        <>
          <Button size="sm" disabled>
            Check again
          </Button>
          <Button size="sm" variant="ghost" disabled>
            Continue without agents
          </Button>
        </>
      );
    }
    case "missing": {
      return (
        <>
          <Button size="sm" onClick={onCheckAgain}>
            Check again
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link to="/" onClick={onEnter}>
              Continue without agents
            </Link>
          </Button>
        </>
      );
    }
  }
}

export function FirstLaunchCard({
  lookup,
  onCheckAgain,
  onCopied,
  onEnter,
}: FirstLaunchCardProps) {
  const missing = lookup.status === "missing";
  return (
    <>
      <Card size="list" edge="border">
        {statusRow(lookup)}
        {missing && (
          <div className="px-4 py-3">
            <p className="mb-2 text-item-detail-muted">
              Install it in a terminal, then sign in by running{" "}
              <code className="font-mono text-command text-foreground">
                claude
              </code>{" "}
              once.
            </p>
            <InstallCommand onCopied={onCopied} />
          </div>
        )}
      </Card>
      <div className="mt-5 flex items-center gap-2">
        <Exits lookup={lookup} onCheckAgain={onCheckAgain} onEnter={onEnter} />
      </div>
      {missing && (
        <p className="mt-3 text-note-muted">
          Without Claude Code you can still read and comment on documents.
        </p>
      )}
    </>
  );
}
