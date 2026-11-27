import type { ClaudeEffort } from "@repo/core/modules/claude-code/claude-code.service";

export interface ClaudeModelResponseDto {
  value: string;
  displayName: string;
  description: string | null;
  effortLevels: ClaudeEffort[];
  supportsFastMode: boolean;
  isDefault: boolean;
  disabled: boolean;
  version: string | null;
  older: boolean;
  resolvedModel: string | null;
}

export interface ListClaudeModelsResponseDto {
  models: ClaudeModelResponseDto[];
  source: "aliases" | "claude-code";
  hooksOff: boolean;
}
