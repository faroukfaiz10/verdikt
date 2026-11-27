import { BannerSlot } from "~/components/app-shell/banner-slot";

type BlockingScreenProps = { label: string; children: React.ReactNode };

export function BlockingScreen({ label, children }: BlockingScreenProps) {
  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background">
      <div className="app-drag h-11 shrink-0" />
      <BannerSlot />
      <main
        aria-label={label}
        className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto pt-blocking"
      >
        <div className="w-full max-w-115 px-6 pb-12">{children}</div>
      </main>
    </div>
  );
}
