export function chosenRepoOf<Repo extends { id: string }>(
  repos: readonly Repo[],
  lastRepo: string | null,
): Repo | null {
  return repos.find((repo) => repo.id === lastRepo) ?? repos[0] ?? null;
}
