import type { Effort } from "@repo/sdk";

import { useSavePreference } from "~/api/preference.mutations";
import { usePreferences } from "~/api/preference.queries";
import { Page, PageHeader, PageSection } from "~/components/app-shell/page";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { EFFORT_LABELS, EFFORTS } from "~/lib/effort";
import { notifySaveRefused } from "~/lib/notify";

export function ClaudeCodeContainer() {
  const preferences = usePreferences();
  const savePreference = useSavePreference(notifySaveRefused);

  const save = (effort: Effort): void => {
    savePreference({ name: "effort", value: effort });
  };

  if (preferences.data === undefined) {
    return null;
  }
  return (
    <Page>
      <PageHeader
        title="Claude Code"
        description="What a new session starts with."
      />
      <PageSection title="Default effort">
        <RadioGroup
          aria-label="Default effort"
          value={preferences.data.effort}
          onValueChange={(value) => {
            const chosen = EFFORTS.find((level) => level === value);
            if (chosen !== undefined) {
              save(chosen);
            }
          }}
        >
          {EFFORTS.map((level) => (
            <div key={level} className="flex items-center gap-2">
              <RadioGroupItem id={`effort-${level}`} value={level} />
              <Label htmlFor={`effort-${level}`}>{EFFORT_LABELS[level]}</Label>
            </div>
          ))}
        </RadioGroup>
        <p className="mt-2 text-note-muted">
          New task and New session start with it. Picking another one there
          holds for that session only.
        </p>
      </PageSection>
    </Page>
  );
}
