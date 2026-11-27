export const LEAK_CYCLES = 20;
export const MAIN_HEAP_LIMIT_MB_PER_CYCLE = 0.05;
export const HOST_LIMIT_MB_PER_CYCLE = 0.5;
const MIN_RISING_SHARE = 0.7;

export type LeakReading = {
  slopeMbPerCycle: number;
  risingShare: number;
  leaking: boolean;
};

export function slope(values: readonly number[]): number {
  const count = values.length;
  const meanX = (count - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / count;
  let top = 0;
  let bottom = 0;
  for (const [index, value] of values.entries()) {
    top += (index - meanX) * (value - meanY);
    bottom += (index - meanX) ** 2;
  }
  return bottom === 0 ? 0 : top / bottom;
}

export function readLeak(
  samples: readonly number[],
  limitMbPerCycle: number,
): LeakReading {
  const values = samples.slice(1);
  const steps = values
    .slice(1)
    .map((value, index) => value - (values[index] ?? 0));
  const risingShare =
    steps.length === 0
      ? 0
      : steps.filter((step) => step > 0).length / steps.length;
  const slopeMbPerCycle = slope(values);
  return {
    slopeMbPerCycle,
    risingShare,
    leaking:
      slopeMbPerCycle > limitMbPerCycle && risingShare >= MIN_RISING_SHARE,
  };
}
