import {
  HOST_FATAL_REASON,
  type HostFatalReason,
} from "@repo/host/host-protocol";

export type HostFatalNotice = {
  title: string;
  detail: string;
};

export function hostFatalNotice(
  reason: HostFatalReason,
): HostFatalNotice | null {
  if (reason === HOST_FATAL_REASON.databaseFromNewerVersion) {
    return {
      title: "Update Verdikt to open your data",
      detail:
        "Your data was saved by a newer version of Verdikt than the one you are running. Install the latest version of Verdikt to open it. Nothing was changed.",
    };
  }
  if (reason === HOST_FATAL_REASON.diskFull) {
    return {
      title: "Your disk is too full to open your data",
      detail:
        "This version of Verdikt needs to update your data, and the disk does not have room to do it safely. Free some space, then open Verdikt again. Nothing was changed.",
    };
  }
  return null;
}
