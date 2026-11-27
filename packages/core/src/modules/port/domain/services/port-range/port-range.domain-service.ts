import { Injectable } from "@nestjs/common";
import { PORT_RANGE_SIZE } from "@repo/core/modules/port/domain/port-range/port-range.aggregate";

const LOWEST_BASE = 4300;
const HIGHEST_BASE = 32_750;

@Injectable()
export class PortRangeDomainService {
  public lowestFree(taken: readonly number[]): number | null {
    const used = new Set(taken);
    for (
      let base = LOWEST_BASE;
      base <= HIGHEST_BASE;
      base += PORT_RANGE_SIZE
    ) {
      if (!used.has(base)) {
        return base;
      }
    }
    return null;
  }
}
