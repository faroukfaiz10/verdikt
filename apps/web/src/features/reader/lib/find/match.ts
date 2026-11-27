const SPACES = /[^\S\n]/g;
const SPACE_RUNS = /\s+/g;

export function foldText(text: string): string {
  const spaced = text.replace(SPACES, " ");
  const lower = spaced.toLowerCase();
  if (lower.length === spaced.length) return lower;
  return Array.from(spaced, (character) => {
    const folded = character.toLowerCase();
    return folded.length === character.length ? folded : character;
  }).join("");
}

export function foldQuery(query: string): string {
  return foldText(query.trim().replace(SPACE_RUNS, " "));
}

export function matchStarts(folded: string, foldedQuery: string): number[] {
  const starts: number[] = [];
  if (foldedQuery === "") return starts;
  for (
    let at = folded.indexOf(foldedQuery);
    at !== -1;
    at = folded.indexOf(foldedQuery, at + foldedQuery.length)
  ) {
    starts.push(at);
  }
  return starts;
}

export function countMatches(folded: string, foldedQuery: string): number {
  if (foldedQuery === "") return 0;
  let count = 0;
  for (
    let at = folded.indexOf(foldedQuery);
    at !== -1;
    at = folded.indexOf(foldedQuery, at + foldedQuery.length)
  ) {
    count += 1;
  }
  return count;
}
