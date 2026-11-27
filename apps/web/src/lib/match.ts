export type Candidate = { name: string; context: string | null };

export type Searchable<Row extends object> = {
  cap: number;
  rows: readonly Row[];
  candidate: (row: Row) => Candidate;
  favoured: (row: Row) => boolean;
  activity: (row: Row) => number;
};

export type Filterable<Row extends object> = Pick<
  Searchable<Row>,
  "rows" | "candidate"
>;

export type Span = readonly [start: number, end: number];

export type Hit<Row> = {
  row: Row;
  nameMarks: readonly Span[];
  contextMarks: readonly Span[];
};

export type Found<Row> = { hits: readonly Hit<Row>[]; work: number };

type Word = { text: string; at: number };

type Entry = {
  name: readonly Word[];
  context: readonly Word[];
  mask: number;
};

type Tally = { work: number };

type QueryWord = { text: string; typos: number; mask: number };

type Probe = { word: QueryWord; tally: Tally };

type Field = "name" | "context";

type Fit = { length: number; edits: number };

type Place = Fit & { field: Field; at: number };

type Attempt = {
  words: readonly QueryWord[];
  required: number;
  tally: Tally;
};

type Match<Row> = { row: Row; places: readonly Place[]; order: number };

type Matched<Row> = { matches: readonly Match<Row>[]; work: number };

type Ranked<Row> = Match<Row> & {
  band: number;
  favoured: boolean;
  activity: number;
};

type Kept<Row> = { ranked: Ranked<Row>[]; cap: number };

type Grid = {
  text: string;
  target: string;
  row: number;
  before: Int32Array;
  previous: Int32Array;
  current: Int32Array;
};

const WORD = /[\p{L}\p{N}]+/gu;

const DIGIT = /\p{N}/u;

const BEYOND_PRINTABLE_ASCII = /[^ -~]/;

const ONE_TYPO_FROM = 4;

const TWO_TYPOS_FROM = 8;

const indexes = new WeakMap<object, WeakMap<object, readonly Entry[]>>();

const entriesByRow = new WeakMap<object, WeakMap<object, Entry>>();

export function search<Row extends object>(
  source: Searchable<Row>,
  query: string,
): Found<Row> {
  const matched = matchesOf(source, query);
  if (matched === null) {
    return { hits: [], work: 0 };
  }
  const kept: Kept<Row> = { ranked: [], cap: source.cap };
  for (const { row, places, order } of matched.matches) {
    keep(kept, {
      row,
      places,
      band: bandOf(places),
      favoured: source.favoured(row),
      activity: source.activity(row),
      order,
    });
  }
  return { hits: kept.ranked.map(hitOf), work: matched.work };
}

export function filter<Row extends object>(
  source: Filterable<Row>,
  query: string,
): Hit<Row>[] {
  const matched = matchesOf(source, query);
  if (matched === null) {
    return source.rows.map((row) => ({ row, nameMarks: [], contextMarks: [] }));
  }
  return matched.matches.map(hitOf);
}

export function prepare<Row extends object>(
  source: Filterable<Row>,
  more: () => boolean,
): boolean {
  if (indexes.get(source.rows)?.has(source.candidate) === true) {
    return true;
  }
  const byRow = rowEntriesOf(source.candidate);
  const tally: Tally = { work: 0 };
  for (const row of source.rows) {
    if (!byRow.has(row)) {
      if (!more()) {
        return false;
      }
      byRow.set(row, entryOf(source.candidate(row), tally));
    }
  }
  indexOf(source, tally);
  return true;
}

function fold(text: string): string {
  const lower = text.toLowerCase();
  if (lower.length === text.length && !BEYOND_PRINTABLE_ASCII.test(lower)) {
    return lower;
  }
  let folded = "";
  for (const char of text) {
    const base = (char.normalize("NFD")[0] ?? char).toLowerCase();
    folded += base.length === char.length ? base : char;
  }
  return folded;
}

function bitOf(code: number): number {
  if (code >= 97 && code <= 122) {
    return 1 << (code - 97);
  }
  if (code >= 48 && code <= 57) {
    return 1 << (26 + ((code - 48) % 5));
  }
  return 1 << 31;
}

function maskOf(text: string): number {
  let mask = 0;
  for (let index = 0; index < text.length; index += 1) {
    mask |= bitOf(text.charCodeAt(index));
  }
  return mask;
}

function wordsOf(text: string | null, tally: Tally): Word[] {
  if (text === null) {
    return [];
  }
  const folded = fold(text);
  tally.work += folded.length;
  return Array.from(folded.matchAll(WORD), (match) => ({
    text: match[0],
    at: match.index,
  }));
}

function entryOf(candidate: Candidate, tally: Tally): Entry {
  const name = wordsOf(candidate.name, tally);
  const context = wordsOf(candidate.context, tally);
  let mask = 0;
  for (const word of [...name, ...context]) {
    mask |= maskOf(word.text);
  }
  return { name, context, mask };
}

function rowEntriesOf(candidate: object): WeakMap<object, Entry> {
  const byRow = entriesByRow.get(candidate) ?? new WeakMap<object, Entry>();
  entriesByRow.set(candidate, byRow);
  return byRow;
}

function indexOf<Row extends object>(
  source: Filterable<Row>,
  tally: Tally,
): readonly Entry[] {
  const byCandidate =
    indexes.get(source.rows) ?? new WeakMap<object, readonly Entry[]>();
  indexes.set(source.rows, byCandidate);
  const known = byCandidate.get(source.candidate);
  if (known !== undefined) {
    return known;
  }
  const byRow = rowEntriesOf(source.candidate);
  const entries = source.rows.map((row) => {
    const kept = byRow.get(row);
    if (kept !== undefined) {
      return kept;
    }
    const entry = entryOf(source.candidate(row), tally);
    byRow.set(row, entry);
    return entry;
  });
  byCandidate.set(source.candidate, entries);
  return entries;
}

function typosFor(text: string): number {
  if (DIGIT.test(text) || text.length < ONE_TYPO_FROM) {
    return 0;
  }
  return text.length >= TWO_TYPOS_FROM ? 2 : 1;
}

function queryWords(query: string): QueryWord[] {
  return Array.from(fold(query).matchAll(WORD), ([text]) => {
    const typos = typosFor(text);
    return {
      text,
      typos,
      mask: typos === 0 ? maskOf(text) : bitOf(text.charCodeAt(0)),
    };
  });
}

function requiredMask(words: readonly QueryWord[]): number {
  let required = 0;
  for (const word of words) {
    required |= word.mask;
  }
  return required;
}

function isPrefix(probe: Probe, target: string): boolean {
  const { text } = probe.word;
  if (text.length > target.length) {
    return false;
  }
  for (let index = 0; index < text.length; index += 1) {
    probe.tally.work += 1;
    if (text.charCodeAt(index) !== target.charCodeAt(index)) {
      return false;
    }
  }
  return true;
}

function cell(grid: Grid, column: number): number {
  const { text, target, row, before, previous, current } = grid;
  const same = text.charCodeAt(row - 1) === target.charCodeAt(column - 1);
  const value = Math.min(
    (previous[column] ?? Infinity) + 1,
    (current[column - 1] ?? Infinity) + 1,
    (previous[column - 1] ?? Infinity) + (same ? 0 : 1),
  );
  const swapped =
    row > 1 &&
    column > 1 &&
    text.charCodeAt(row - 1) === target.charCodeAt(column - 2) &&
    text.charCodeAt(row - 2) === target.charCodeAt(column - 1);
  return swapped
    ? Math.min(value, (before[column - 2] ?? Infinity) + 1)
    : value;
}

function prefixDistances(probe: Probe, target: string): Int32Array | null {
  const { text, typos } = probe.word;
  const beyond = typos + 1;
  const columns = Math.min(target.length, text.length + typos) + 1;
  let before = new Int32Array(columns);
  let previous = new Int32Array(columns);
  let current = new Int32Array(columns);
  for (let column = 0; column < columns; column += 1) {
    previous[column] = Math.min(column, beyond);
  }
  for (let row = 1; row <= text.length; row += 1) {
    current.fill(beyond);
    current[0] = Math.min(row, beyond);
    const grid: Grid = { text, target, row, before, previous, current };
    let least = Math.min(row, beyond);
    const last = Math.min(columns - 1, row + typos);
    for (let column = Math.max(1, row - typos); column <= last; column += 1) {
      probe.tally.work += 1;
      const value = Math.min(cell(grid, column), beyond);
      current[column] = value;
      least = Math.min(least, value);
    }
    if (least >= beyond) {
      return null;
    }
    [before, previous, current] = [previous, current, before];
  }
  return previous;
}

function fitIn(probe: Probe, word: Word): Fit | null {
  const { text, typos } = probe.word;
  if (isPrefix(probe, word.text)) {
    return { length: text.length, edits: 0 };
  }
  if (typos === 0 || text.charCodeAt(0) !== word.text.charCodeAt(0)) {
    return null;
  }
  const shortest = Math.max(1, text.length - typos);
  const longest = Math.min(word.text.length, text.length + typos);
  if (longest < shortest) {
    return null;
  }
  const distances = prefixDistances(probe, word.text);
  if (distances === null) {
    return null;
  }
  let best: Fit | null = null;
  for (let length = longest; length >= shortest; length -= 1) {
    const edits = distances[length] ?? typos + 1;
    if (edits <= typos && (best === null || edits < best.edits)) {
      best = { length, edits };
    }
  }
  return best;
}

function bestIn(
  probe: Probe,
  scope: { field: Field; words: readonly Word[] },
): Place | null {
  let best: Place | null = null;
  for (const word of scope.words) {
    const fit = fitIn(probe, word);
    if (fit !== null && (best === null || fit.edits < best.edits)) {
      best = { ...fit, field: scope.field, at: word.at };
      if (fit.edits === 0) {
        return best;
      }
    }
  }
  return best;
}

function bestPlace(probe: Probe, entry: Entry): Place | null {
  const inName = bestIn(probe, { field: "name", words: entry.name });
  if (inName?.edits === 0) {
    return inName;
  }
  const inContext = bestIn(probe, { field: "context", words: entry.context });
  if (inName === null || inContext === null) {
    return inName ?? inContext;
  }
  return inContext.edits < inName.edits ? inContext : inName;
}

function placesOf(attempt: Attempt, entry: Entry): Place[] | null {
  attempt.tally.work += 1;
  if ((entry.mask & attempt.required) !== attempt.required) {
    return null;
  }
  const places: Place[] = [];
  for (const word of attempt.words) {
    const place = bestPlace({ word, tally: attempt.tally }, entry);
    if (place === null) {
      return null;
    }
    places.push(place);
  }
  return places;
}

function matchesOf<Row extends object>(
  source: Filterable<Row>,
  query: string,
): Matched<Row> | null {
  const words = queryWords(query);
  if (words.length === 0) {
    return null;
  }
  const tally: Tally = { work: 0 };
  const entries = indexOf(source, tally);
  const attempt: Attempt = { words, required: requiredMask(words), tally };
  const matches: Match<Row>[] = [];
  source.rows.forEach((row, order) => {
    const entry = entries[order];
    const places = entry === undefined ? null : placesOf(attempt, entry);
    if (places !== null) {
      matches.push({ row, places, order });
    }
  });
  return { matches, work: tally.work };
}

function bandOf(places: readonly Place[]): number {
  const byContextAlone = places.every((place) => place.field === "context");
  const withinBand = byContextAlone ? 1 : 0;
  if (places.some((place) => place.edits > 0)) {
    return 4 + withinBand;
  }
  return places.some((place) => place.field === "context") ? 2 + withinBand : 0;
}

function outranks<Row>(next: Ranked<Row>, kept: Ranked<Row>): boolean {
  if (next.band !== kept.band) {
    return next.band < kept.band;
  }
  if (next.favoured !== kept.favoured) {
    return next.favoured;
  }
  if (next.activity !== kept.activity) {
    return next.activity > kept.activity;
  }
  return next.order < kept.order;
}

function keep<Row>(kept: Kept<Row>, next: Ranked<Row>): void {
  const { ranked, cap } = kept;
  const last = ranked.at(-1);
  if (ranked.length >= cap && (last === undefined || !outranks(next, last))) {
    return;
  }
  const at = ranked.findIndex((other) => outranks(next, other));
  ranked.splice(at === -1 ? ranked.length : at, 0, next);
  if (ranked.length > cap) {
    ranked.pop();
  }
}

function spansOf(places: readonly Place[], field: Field): Span[] {
  const sorted = places
    .filter((place) => place.field === field)
    .map((place): [number, number] => [place.at, place.at + place.length])
    .toSorted((first, second) => first[0] - second[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

function hitOf<Row>(match: Match<Row>): Hit<Row> {
  return {
    row: match.row,
    nameMarks: spansOf(match.places, "name"),
    contextMarks: spansOf(match.places, "context"),
  };
}
