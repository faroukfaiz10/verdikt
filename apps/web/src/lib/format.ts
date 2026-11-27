const COUNT = new Intl.NumberFormat("en");

const SECONDS = new Intl.NumberFormat("en", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const CHANGE = new Intl.NumberFormat("en", { signDisplay: "always" });

const PERCENT = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 0,
});

export function formatChange(value: number): string {
  return CHANGE.formatToParts(value)
    .map((part) => (part.type === "minusSign" ? "\u2212" : part.value))
    .join("");
}

export function formatCount(value: number): string {
  return COUNT.format(value);
}

export function formatPercent(ratio: number): string {
  return PERCENT.format(ratio);
}

export function formatSeconds(value: number): string {
  return SECONDS.format(value);
}
