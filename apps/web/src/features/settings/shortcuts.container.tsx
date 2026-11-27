import { SHORTCUTS } from "@repo/sdk/electron-bridge";

import { Page, PageHeader } from "~/components/app-shell/page";
import { ShortcutsTable } from "~/features/settings/components/shortcuts-table";
import { hostPlatform } from "~/lib/host";

export function ShortcutsContainer() {
  return (
    <Page>
      <PageHeader
        title="Shortcuts"
        description="Fixed: they never change without warning. Those marked “Terminal too” also work while Claude has focus."
      />
      <ShortcutsTable shortcuts={SHORTCUTS} platform={hostPlatform} />
    </Page>
  );
}
