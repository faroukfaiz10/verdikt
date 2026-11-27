export const PROBE_OWNER = { kind: "claude-code", id: "models" } as const;

export const STRICT_MCP_FLAG = "--strict-mcp-config";

export const PROBE_ARGS: readonly string[] = [
  "-p",
  "--input-format",
  "stream-json",
  "--output-format",
  "stream-json",
  "--verbose",
  "--no-session-persistence",
  STRICT_MCP_FLAG,
  "--settings",
  JSON.stringify({ disableAllHooks: true }),
];

export const PROBE_REQUEST_IDS = {
  initialize: "verdikt-initialize",
  listModels: "verdikt-list-models",
  getSettings: "verdikt-get-settings",
} as const;

export const PROBE_REQUESTS = [
  { id: PROBE_REQUEST_IDS.initialize, subtype: "initialize" },
  { id: PROBE_REQUEST_IDS.listModels, subtype: "list_models" },
  { id: PROBE_REQUEST_IDS.getSettings, subtype: "get_settings" },
]
  .map(({ id, subtype }) =>
    JSON.stringify({
      type: "control_request",
      request_id: id,
      request: { subtype },
    }),
  )
  .map((line) => `${line}\n`)
  .join("");

export const PROBE_OUTPUT_LIMIT_BYTES = 1024 * 1024;

export const PROBE_END_GRACE_MS = 2000;

export const UNSUPPORTED_REQUEST = "Unsupported control request subtype";

export const MANAGED_MCP_REFUSAL = "enterprise MCP config";

export const DEFAULT_MODEL_ROW = "default";

export const FLAG_SETTINGS = "flagSettings";

export const THEME_MAX_LENGTH = 100;

export const LISTING_LIMITS = {
  models: 100,
  displayName: 100,
  description: 300,
} as const;

export const MODEL_VALUE = /^[A-Za-z0-9][\w.:@/[\]-]*$/u;

export const MODEL_VALUE_MAX_LENGTH = 200;
