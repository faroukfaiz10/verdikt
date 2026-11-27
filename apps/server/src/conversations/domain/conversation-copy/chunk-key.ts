export interface ChunkKeyParts {
  organizationId: string;
  copyId: string;
  seq: number;
  hash: string;
}

export function chunkKeyOf({
  organizationId,
  copyId,
  seq,
  hash,
}: ChunkKeyParts): string {
  return `conversations/${organizationId}/${copyId}/${seq}_${hash}`;
}
