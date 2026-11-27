import type { ServerConnection } from "@repo/sdk";

export type SharingPause = {
  outdated: "app" | "server";
  version: string;
  neededVersion: string;
  organisation: string;
};

export function sharingPauseOf(
  connection: ServerConnection | null,
): SharingPause | null {
  const incompatibility = connection?.incompatibility ?? null;
  if (connection === null || incompatibility === null) {
    return null;
  }
  return {
    ...incompatibility,
    organisation: connection.organisation.name,
  };
}
