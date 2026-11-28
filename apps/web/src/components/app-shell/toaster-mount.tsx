import { useToasterRequested } from "~/hooks/use-toaster-requested";
import { loadedCode, loadedComponent } from "~/lib/loaded-code";
import { loadSonner } from "~/lib/notify";

const Toaster = loadedComponent(
  loadedCode(async () => (await loadSonner())?.Toaster ?? NoToaster, "notices"),
);

export function ToasterMount() {
  const requested = useToasterRequested();

  if (!requested) {
    return null;
  }
  return <Toaster />;
}

function NoToaster() {
  return null;
}
