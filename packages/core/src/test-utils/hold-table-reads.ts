import type { ProcessRow } from "@repo/core/libs/process/process-tree";
import { expect, vi } from "vitest";

export function afterTheScan(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

export interface HeldTableReads {
  hold: number;
  reads: number;
  release: () => void;
  whenHeld: (count: number) => Promise<void>;
  whenAnotherRead: () => Promise<void>;
}

export function holdTableReads(port: {
  rows: ProcessRow[];
  readTable: () => Promise<ProcessRow[]>;
}): HeldTableReads {
  const held: (() => void)[] = [];
  const gate: HeldTableReads = {
    hold: 0,
    reads: 0,
    release: (): void => {
      held.shift()?.();
    },
    whenHeld: (count: number): Promise<void> =>
      vi.waitFor(
        () => {
          expect(held).toHaveLength(count);
        },
        { interval: 1 },
      ),
    whenAnotherRead: async (): Promise<void> => {
      const seen = gate.reads;
      await vi.waitFor(
        () => {
          expect(gate.reads).toBeGreaterThan(seen);
        },
        { interval: 1 },
      );
      await afterTheScan();
    },
  };
  vi.spyOn(port, "readTable").mockImplementation(() => {
    const photo = [...port.rows];
    gate.reads += 1;
    if (gate.hold === 0) {
      return Promise.resolve(photo);
    }
    gate.hold -= 1;
    return new Promise<ProcessRow[]>((resolve) => {
      held.push(() => {
        resolve(photo);
      });
    });
  });
  return gate;
}
