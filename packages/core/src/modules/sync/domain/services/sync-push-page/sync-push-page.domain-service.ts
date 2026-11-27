import { Injectable } from "@nestjs/common";

export const PUSH_MUTATIONS_MAX = 100;

export const PUSH_BYTES_MAX = 4 * 1024 * 1024;

export interface SyncPushPageInput<Row> {
  clientId: string;
  firstId: number;
  name: string;
  rows: readonly Row[];
}

export interface SyncPushPage<Row> {
  kept: Row[];
  tooLarge: Row | null;
}

const encoder = new TextEncoder();

function bytesOf(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).byteLength;
}

@Injectable()
export class SyncPushPageDomainService {
  public pageOf<Row>({
    clientId,
    firstId,
    name,
    rows,
  }: SyncPushPageInput<Row>): SyncPushPage<Row> {
    const kept: Row[] = [];
    let bytes = bytesOf({ clientId, mutations: [] });
    for (const args of rows.slice(0, PUSH_MUTATIONS_MAX)) {
      const id = firstId + kept.length;
      const size = bytesOf({ id, name, args }) + (kept.length > 0 ? 1 : 0);
      if (bytes + size > PUSH_BYTES_MAX) {
        return { kept, tooLarge: kept.length === 0 ? args : null };
      }
      kept.push(args);
      bytes += size;
    }
    return { kept, tooLarge: null };
  }
}
