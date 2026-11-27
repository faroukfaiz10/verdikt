export function blobKeyOf(organizationId: string, hash: string): string {
  return `${organizationId}/${hash.slice(0, 2)}/${hash}`;
}
