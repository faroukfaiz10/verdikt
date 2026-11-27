export type ShellEnvironmentMode = "read" | "skip";

export function shellEnvironmentMode({
  requested,
  platform,
  fromTerminal,
}: {
  requested: string | undefined;
  platform: NodeJS.Platform;
  fromTerminal: boolean;
}): ShellEnvironmentMode {
  return requested === "skip" || platform === "win32" || fromTerminal
    ? "skip"
    : "read";
}
