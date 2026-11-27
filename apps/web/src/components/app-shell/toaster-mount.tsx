import { lazy, Suspense } from "react";

import { useToasterRequested } from "~/hooks/use-toaster-requested";
import { loadSonner } from "~/lib/notify";

const LazyToaster = lazy(loadToaster);

export function ToasterMount() {
  const requested = useToasterRequested();

  if (!requested) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <LazyToaster />
    </Suspense>
  );
}

async function loadToaster() {
  const loaded = await loadSonner();
  return { default: loaded?.Toaster ?? NoToaster };
}

function NoToaster() {
  return null;
}
