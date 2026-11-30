import { BannerSlot } from "~/components/app-shell/banner-slot";
import { Stage } from "~/components/ui/stage";

type BlockingScreenProps = { label: string; children: React.ReactNode };

export function BlockingScreen({ label, children }: BlockingScreenProps) {
  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background">
      <div className="app-drag h-11 shrink-0" />
      <BannerSlot />
      <main aria-label={label} className="flex min-h-0 flex-1 flex-col">
        <Stage>
          <div className="mx-auto w-full max-w-115 px-6">{children}</div>
        </Stage>
      </main>
    </div>
  );
}
