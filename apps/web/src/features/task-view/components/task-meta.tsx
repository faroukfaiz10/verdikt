import { FolderGit2, GitBranch } from "lucide-react";

type TaskMetaProps = {
  repoName: string | null;
  branch: string | null;
  children?: React.ReactNode;
};

export function TaskMeta({ repoName, branch, children }: TaskMetaProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-row-muted">
      {repoName !== null && (
        <span className="flex items-center gap-1.5">
          <FolderGit2 aria-hidden="true" className="size-3.5" />
          <span className="sr-only">Repository </span>
          {repoName}
        </span>
      )}
      {branch !== null && (
        <span className="flex min-w-0 items-center gap-1.5">
          <GitBranch aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="sr-only">Branch </span>
          <span className="truncate font-mono text-command">{branch}</span>
        </span>
      )}
      {children}
    </div>
  );
}
