import { exceptionCodeOf } from "@repo/sdk/electron-client";

import { useSavePreference } from "~/api/preference.mutations";
import { useAddRepo } from "~/api/repo.mutations";
import { notify, notifySaveRefused } from "~/lib/notify";

export function useAddRepository(): () => void {
  const addRepo = useAddRepo();
  const choose = useSavePreference(notifySaveRefused);
  return () => {
    addRepo.mutate(undefined, {
      onSuccess: (added) => {
        if (added !== null) {
          choose({ name: "lastRepo", value: added.id });
        }
      },
      onError: (error) => {
        notify(exceptionCodeOf(error) ?? "REPO.NOT_ADDED");
      },
    });
  };
}
