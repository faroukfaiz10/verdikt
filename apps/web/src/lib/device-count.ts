import { formatCount } from "~/lib/number-format";

const PLURAL = new Intl.PluralRules("en");

function isOne(count: number): boolean {
  return PLURAL.select(count) === "one";
}

export function theirDevices(count: number): string {
  return isOne(count) ? "their device" : `their ${formatCount(count)} devices`;
}

export function theirDevicesAre(count: number): string {
  return `${theirDevices(count)} ${isOne(count) ? "is" : "are"}`;
}
