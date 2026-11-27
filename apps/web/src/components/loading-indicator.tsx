export function LoadingIndicator() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex flex-1 appear-late items-center justify-center"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="size-8 animate-spin motion-reduce:animate-pulse!"
      >
        <circle cx="12" cy="12" r="10" className="stroke-muted" />
        <path d="M12 2a10 10 0 0 1 10 10" className="stroke-foreground" />
      </svg>
      <span className="sr-only">Loading</span>
    </div>
  );
}
