export type TerminalSurface = "code" | "page";

type SurfaceLook = {
  token: string;
  ground: string;
  inset: string;
};

export const TERMINAL_SURFACES: Record<TerminalSurface, SurfaceLook> = {
  code: { token: "--code", ground: "bg-code", inset: "p-2" },
  page: { token: "--background", ground: "bg-background", inset: "px-4 py-3" },
};
