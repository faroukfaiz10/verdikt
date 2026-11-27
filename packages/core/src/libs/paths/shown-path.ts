export function shownPath({
  path,
  home,
}: {
  path: string;
  home: string;
}): string {
  return path === home || path.startsWith(`${home}/`)
    ? `~${path.slice(home.length)}`
    : path;
}
