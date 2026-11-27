import "~/app.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { NotFound } from "~/components/app-shell/not-found";
import { RouteError } from "~/components/app-shell/route-error";
import { LoadingIndicator } from "~/components/loading-indicator";
import { NoHost } from "~/components/no-host";
import { hostAvailable, onHostReconnect } from "~/lib/host";
import { retryUnlessExceptionCode } from "~/lib/retry";
import { routeTree } from "~/routeTree.gen";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: retryUnlessExceptionCode } },
});

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultPendingComponent: LoadingIndicator,
  defaultStructuralSharing: true,
  defaultErrorComponent: RouteError,
  defaultNotFoundComponent: NotFound,
});

onHostReconnect(() => {
  void queryClient.invalidateQueries();
  void router.invalidate();
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    title?: string;
    rightPanel?: boolean;
    memberTask?: boolean;
  }
}

const container = document.getElementById("app");

if (container) {
  createRoot(container).render(
    <StrictMode>
      {hostAvailable ? (
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      ) : (
        <NoHost />
      )}
    </StrictMode>,
  );
}
