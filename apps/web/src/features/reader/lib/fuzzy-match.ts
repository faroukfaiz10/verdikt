export type FuzzyMatch = {
  path: string;
  score: number;
  positions: readonly number[];
};

type FileSearchResult = {
  matches: readonly FuzzyMatch[];
  total: number;
};

export type FileSearch = {
  search: (query: string) => FileSearchResult;
};

type Probe = { query: string; target: string; from: number };

type Narrowing = { query: string; count: number; result: FileSearchResult };

const SHOWN = 60;

const NAME_BONUS = 40;

const LENGTH_COST = 0.05;

const NO_RESULT: FileSearchResult = { matches: [], total: 0 };

function isSeparator(code: number): boolean {
  return (
    code === 47 ||
    code === 45 ||
    code === 95 ||
    code === 46 ||
    code === 32 ||
    (code >= 9 && code <= 13)
  );
}

function walk(probe: Probe, positions: number[] | null): number | null {
  const { query, target, from } = probe;
  let score = 0;
  let next = from;
  let last = -2;
  for (let index = 0; index < query.length; index += 1) {
    const found = target.indexOf(query.charAt(index), next);
    if (found === -1) return null;
    score += 1;
    if (found === last + 1) score += 6;
    if (
      found === from ||
      found === 0 ||
      isSeparator(target.charCodeAt(found - 1))
    ) {
      score += 8;
    }
    score -= Math.min(4, (found - next) * 0.5);
    positions?.push(found);
    last = found;
    next = found + 1;
  }
  return score;
}

function normalized(query: string): string {
  return query.toLowerCase().replace(/\s+/gu, "");
}

export function fuzzyMatch(query: string, target: string): FuzzyMatch | null {
  const wanted = normalized(query);
  if (wanted === "") return null;
  const lower = target.toLowerCase();
  const nameStart = lower.lastIndexOf("/") + 1;
  const byName: number[] = [];
  const nameScore = walk(
    { query: wanted, target: lower, from: nameStart },
    byName,
  );
  if (nameScore !== null) {
    return {
      path: target,
      score: nameScore + NAME_BONUS - target.length * LENGTH_COST,
      positions: byName,
    };
  }
  const byPath: number[] = [];
  const pathScore = walk({ query: wanted, target: lower, from: 0 }, byPath);
  return pathScore === null
    ? null
    : {
        path: target,
        score: pathScore - target.length * LENGTH_COST,
        positions: byPath,
      };
}

export function createFileSearch(files: readonly string[]): FileSearch {
  const lower = files.map((file) => file.toLowerCase());
  const nameStarts = Int32Array.from(
    lower,
    (file) => file.lastIndexOf("/") + 1,
  );
  const matched = new Int32Array(files.length);
  const bestIndex = new Int32Array(SHOWN);
  const bestScore = new Float64Array(SHOWN);
  let narrowing: Narrowing | null = null;

  const scoreAt = (probe: Probe, index: number): number | null => {
    const length = (files[index] ?? "").length;
    probe.target = lower[index] ?? "";
    probe.from = nameStarts[index] ?? 0;
    const byName = walk(probe, null);
    if (byName !== null) return byName + NAME_BONUS - length * LENGTH_COST;
    probe.from = 0;
    const byPath = walk(probe, null);
    return byPath === null ? null : byPath - length * LENGTH_COST;
  };

  let shown = 0;

  const keep = (index: number, score: number): void => {
    if (shown === SHOWN && score <= (bestScore[SHOWN - 1] ?? 0)) return;
    let slot = shown === SHOWN ? SHOWN - 1 : shown;
    while (slot > 0 && (bestScore[slot - 1] ?? 0) < score) {
      bestScore[slot] = bestScore[slot - 1] ?? 0;
      bestIndex[slot] = bestIndex[slot - 1] ?? 0;
      slot -= 1;
    }
    bestScore[slot] = score;
    bestIndex[slot] = index;
    if (shown < SHOWN) shown += 1;
  };

  const shownMatches = (wanted: string): FuzzyMatch[] => {
    const matches: FuzzyMatch[] = [];
    for (let slot = 0; slot < shown; slot += 1) {
      const match = fuzzyMatch(wanted, files[bestIndex[slot] ?? 0] ?? "");
      if (match !== null) matches.push(match);
    }
    return matches;
  };

  const search = (query: string): FileSearchResult => {
    const wanted = normalized(query);
    if (wanted === "") {
      narrowing = null;
      return NO_RESULT;
    }
    if (narrowing?.query === wanted) return narrowing.result;
    const narrowed =
      narrowing !== null && wanted.startsWith(narrowing.query)
        ? narrowing.count
        : null;
    const probe: Probe = { query: wanted, target: "", from: 0 };
    let count = 0;
    shown = 0;
    for (let at = 0; at < (narrowed ?? files.length); at += 1) {
      const index = narrowed === null ? at : (matched[at] ?? 0);
      const score = scoreAt(probe, index);
      if (score === null) continue;
      matched[count] = index;
      count += 1;
      keep(index, score);
    }
    const result = { matches: shownMatches(wanted), total: count };
    narrowing = { query: wanted, count, result };
    return result;
  };

  return { search };
}
