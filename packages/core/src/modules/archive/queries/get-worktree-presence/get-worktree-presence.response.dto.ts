export type MissingBranchState = "kept" | "gone" | "unknown";

export interface MissingWorktreeResponseDto {
  kind: "missing";
  shown: string;
  branch: { name: string; state: MissingBranchState; base: string | null };
}

export type WorktreePresenceResponseDto =
  | { kind: "present" }
  | MissingWorktreeResponseDto;
