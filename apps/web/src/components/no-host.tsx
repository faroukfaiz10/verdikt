import { StatusCard } from "~/components/status-card";

export function NoHost() {
  return (
    <div className="flex h-dvh flex-col">
      <StatusCard
        title="No host connected"
        description="Verdikt runs coding agents through its desktop app. Open the app to connect to the host on this machine."
      />
    </div>
  );
}
