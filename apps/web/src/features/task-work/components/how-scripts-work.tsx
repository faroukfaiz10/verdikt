import { Link } from "@tanstack/react-router";

export function HowScriptsWork() {
  return (
    <Link
      to="/settings/scripts"
      className="shrink-0 text-row-muted underline-offset-2 hover:text-foreground hover:underline"
    >
      How scripts work
    </Link>
  );
}
