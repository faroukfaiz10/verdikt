import { Card } from "~/components/ui/card";
import { formatCount } from "~/lib/format";

const PORTS_EXAMPLE = [
  "#!/usr/bin/env bash",
  "pnpm install --frozen-lockfile",
  "cp ../.env.local .env.local",
  "PORT=$VERDIKT_PORT docker compose up -d",
].join("\n");

function Explained({
  title,
  children,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 p-4">
      <div className="text-body font-medium">{title}</div>
      {children}
    </div>
  );
}

function Code({ children }: { children: string }) {
  return <code className="font-mono text-command">{children}</code>;
}

export function ScriptsExplained({
  portRangeSize,
}: {
  portRangeSize: number | undefined;
}) {
  return (
    <Card size="list">
      <Explained
        title={
          <code className="font-mono text-row font-medium">
            .verdikt/launch.sh
          </code>
        }
      >
        <p className="text-body-muted">
          Runs once in the new worktree, before the agent starts: install
          dependencies, copy <Code>.env</Code>, start Docker. If it fails, the
          agent does not start and its log shows instead.
        </p>
      </Explained>
      <Explained
        title={
          <code className="font-mono text-row font-medium">
            .verdikt/teardown.sh
          </code>
        }
      >
        <p className="text-body-muted">
          Runs when the task is turned off or archived: stop containers, free
          ports.
        </p>
      </Explained>
      <Explained title="Ports">
        <p className="text-body-muted">
          Each task receives in <Code>VERDIKT_PORT</Code>{" "}
          {portRangeSize === undefined
            ? "the first port of a range"
            : `the first of ${formatCount(portRangeSize)} ports`}{" "}
          of its own, so two worktrees of a repo never fight over a port.
        </p>
        <Card tone="code" size="snippet">
          <pre className="overflow-x-auto px-3 py-2.5 font-mono text-command text-code-foreground">
            {PORTS_EXAMPLE}
          </pre>
        </Card>
      </Explained>
    </Card>
  );
}
