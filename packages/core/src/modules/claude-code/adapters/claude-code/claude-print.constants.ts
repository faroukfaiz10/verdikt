import { STRICT_MCP_FLAG } from "@repo/core/modules/claude-code/adapters/claude-code/claude-control.constants";

export const PRINT_OWNER = { kind: "claude-code", id: "print" } as const;

export const PRINT_ENV: Readonly<Record<string, string>> = {
  CLAUDE_CODE_ENTRYPOINT: "sdk-cli",
  CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
};

export const PRINT_OUTPUT_LIMIT_BYTES = 4 * 1024;

export const PRINT_END_GRACE_MS = 2000;

export const UNKNOWN_OPTION = "unknown option";

export function printArgs(model: string, system: string): string[] {
  return [
    "-p",
    "--model",
    model,
    "--output-format",
    "text",
    "--no-session-persistence",
    STRICT_MCP_FLAG,
    "--settings",
    JSON.stringify({ disableAllHooks: true }),
    "--tools",
    "",
    "--max-turns",
    "1",
    "--system-prompt",
    system,
  ];
}
