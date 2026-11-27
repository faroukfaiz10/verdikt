import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";

import { BannerSlotProvider } from "~/components/app-shell/banner-slot";
import { ToasterMount } from "~/components/app-shell/toaster-mount";
import { TooltipProvider } from "~/components/ui/tooltip";
import { CommandMenuContainer } from "~/features/command-menu/command-menu.container";
import { HostConnectionContainer } from "~/features/host/host-connection.container";
import { ServerCompatibilityContainer } from "~/features/server/server-compatibility.container";
import { ShortcutsContainer } from "~/features/shortcuts/shortcuts.container";
import { SyncStatusContainer } from "~/features/sync/sync-status.container";
import { useAppLink } from "~/hooks/use-app-link";
import {
  claudeCodeQuery,
  serverQuery,
  syncModeQuery,
  syncStatusQuery,
} from "~/lib/host-queries";

export type RouterContext = { queryClient: QueryClient };

function RootLayout() {
  useAppLink();

  return (
    <TooltipProvider>
      <BannerSlotProvider>
        <HostConnectionContainer />
        <ToasterMount />
        <ShortcutsContainer />
        <CommandMenuContainer />
        <ServerCompatibilityContainer />
        <SyncStatusContainer />
        <Outlet />
      </BannerSlotProvider>
    </TooltipProvider>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: ({ context }) => {
    void context.queryClient.query(syncModeQuery()).catch(() => null);
    void context.queryClient.query(syncStatusQuery()).catch(() => null);
    void context.queryClient.query(serverQuery()).catch(() => null);
    void context.queryClient.query(claudeCodeQuery()).catch(() => null);
  },
  component: RootLayout,
});
