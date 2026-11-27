import type { Measure } from "./bench-measure.js";

export function measureForCommit(
  measures: readonly Measure[],
  commit: string,
): Measure | null {
  return (
    measures
      .filter(
        (measure) =>
          measure.app.commit === commit &&
          measure.app.dirty === false &&
          measure.verdict.status === "conclusive",
      )
      .toSorted((a, b) => a.takenAt.localeCompare(b.takenAt))
      .at(-1) ?? null
  );
}

export function distRefusal(input: {
  commit: string;
  dirty: boolean;
  measures: readonly Measure[];
}): string | null {
  if (input.dirty) {
    return "the repo is modified, so a measure would not match the code: commit first";
  }
  if (measureForCommit(input.measures, input.commit) === null) {
    return `no conclusive measure of ${input.commit}: run pnpm --filter desktop package, then bench, on this commit`;
  }
  return null;
}
