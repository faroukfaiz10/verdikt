import { useSyncStatus } from "~/api/sync.queries";
import {
  NOT_SYNCING,
  type OrganizationSync,
  organizationSync,
} from "~/features/settings/lib/organization-sync";

export function useOrganizationSync(): OrganizationSync {
  return useSyncStatus(organizationSync).data ?? NOT_SYNCING;
}
