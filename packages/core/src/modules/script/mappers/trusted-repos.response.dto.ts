import type { ScriptName } from "@repo/core/modules/script/script.config";

export interface TrustedRepoScriptResponseDto {
  script: ScriptName;
  file: string;
}

export interface TrustedRepoResponseDto {
  repoId: string;
  name: string;
  scripts: TrustedRepoScriptResponseDto[];
}

export interface TrustedReposResponseDto {
  repos: TrustedRepoResponseDto[];
  portRangeSize: number;
}
