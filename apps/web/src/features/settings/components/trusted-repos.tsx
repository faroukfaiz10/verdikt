import type { TrustedRepo } from "@repo/sdk";

import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { scriptFileName } from "~/lib/script-file";

type TrustedReposProps = {
  repos: TrustedRepo[];
  onRevoke: (repoId: string) => void;
};

function trustOf(repo: TrustedRepo): string {
  return repo.scripts.length === 0
    ? "Not run yet"
    : `Trusted · ${repo.scripts.map(scriptFileName).join(", ")}`;
}

export function TrustedRepos({ repos, onRevoke }: TrustedReposProps) {
  if (repos.length === 0) {
    return (
      <p className="text-row-muted">
        No repository yet. Add one from New task.
      </p>
    );
  }
  return (
    <Card size="list" role="list" aria-label="Repositories you trust">
      {repos.map((repo) => (
        <div
          role="listitem"
          tabIndex={-1}
          key={repo.repoId}
          className="flex min-h-16 items-center gap-4 px-4 py-2.5"
        >
          <div className="min-w-0 flex-1">
            <div className="truncate font-mono text-row font-medium">
              {repo.name}
            </div>
            <div className="mt-0.5 text-item-detail-muted">{trustOf(repo)}</div>
          </div>
          {repo.scripts.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Revoke ${repo.name}`}
              onClick={(event) => {
                event.currentTarget
                  .closest<HTMLElement>('[role="listitem"]')
                  ?.focus();
                onRevoke(repo.repoId);
              }}
            >
              Revoke
            </Button>
          )}
        </div>
      ))}
    </Card>
  );
}
