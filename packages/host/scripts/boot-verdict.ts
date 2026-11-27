export type BootSamples = { coldMs: number; warmMs: readonly number[] };

export type BootLimits = { budgetMs: number; medianCeilingMs: number };

const COLD_BUDGETS = 2;

export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

export function secondFastest(values: readonly number[]): number {
  return values.toSorted((a, b) => a - b)[1] ?? Number.POSITIVE_INFINITY;
}

export function bootFailures(
  { coldMs, warmMs }: BootSamples,
  { budgetMs, medianCeilingMs }: BootLimits,
): string[] {
  const coldLimitMs = budgetMs * COLD_BUDGETS;
  const checks = [
    {
      name: "second fastest warm start",
      value: secondFastest(warmMs),
      limit: budgetMs,
      limitName: "the budget",
    },
    {
      name: "warm median",
      value: median(warmMs),
      limit: medianCeilingMs,
      limitName: "its ceiling",
    },
    {
      name: "cold start",
      value: coldMs,
      limit: coldLimitMs,
      limitName: "twice the budget,",
    },
  ];
  return checks
    .filter(({ value, limit }) => value > limit)
    .map(
      ({ name, value, limit, limitName }) =>
        `${name} ${value.toFixed(1)} ms exceeds ${limitName} ${String(limit)} ms`,
    );
}
