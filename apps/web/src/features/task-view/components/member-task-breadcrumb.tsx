import { Link } from "@tanstack/react-router";

type MemberTaskBreadcrumbProps = {
  memberName: string;
  title: string;
};

export function MemberTaskBreadcrumb({
  memberName,
  title,
}: MemberTaskBreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
      <Link
        to="/board"
        className="shrink-0 rounded-sm text-intro-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Board
      </Link>
      <Separator />
      <span className="shrink-0 text-intro-muted">{memberName}</span>
      <Separator />
      <span className="truncate text-item-title">{title}</span>
    </nav>
  );
}

function Separator() {
  return (
    <span
      aria-hidden="true"
      className="text-intro-muted text-muted-foreground/50"
    >
      /
    </span>
  );
}
