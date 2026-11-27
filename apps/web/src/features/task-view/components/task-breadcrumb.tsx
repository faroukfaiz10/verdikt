import { FolderGit2 } from "lucide-react";

type TaskBreadcrumbProps = {
  repoName: string | null;
  title: string;
};

export function TaskBreadcrumb({ repoName, title }: TaskBreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
      {repoName !== null && (
        <>
          <span className="flex shrink-0 items-center gap-1.5 text-intro-muted">
            <FolderGit2 aria-hidden="true" className="size-3.5" />
            {repoName}
          </span>
          <span
            aria-hidden="true"
            className="text-intro-muted text-muted-foreground/50"
          >
            /
          </span>
        </>
      )}
      <span className="truncate text-item-title">{title}</span>
    </nav>
  );
}
