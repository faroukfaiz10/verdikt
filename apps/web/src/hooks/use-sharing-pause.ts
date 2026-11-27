import { useServer } from "~/api/server.queries";
import { type SharingPause, sharingPauseOf } from "~/lib/sharing-pause";

export function useSharingPause(): SharingPause | null {
  return sharingPauseOf(useServer().data?.connection ?? null);
}
