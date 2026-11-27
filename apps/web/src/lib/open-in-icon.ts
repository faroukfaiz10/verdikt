import type { OpenInItem } from "@repo/sdk";
import {
  AppWindow,
  FolderOpen,
  type LucideIcon,
  SquareTerminal,
} from "lucide-react";

export function openInIcon(kind: OpenInItem["kind"]): LucideIcon {
  if (kind === "finder") {
    return FolderOpen;
  }
  return kind === "editor" ? AppWindow : SquareTerminal;
}
