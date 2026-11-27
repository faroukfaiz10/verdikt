import type {
  ClaudeEffort,
  ListedModel,
  ModelListing,
  OwnSettings,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-code.types";
import {
  DEFAULT_MODEL_ROW,
  FLAG_SETTINGS,
  LISTING_LIMITS,
  MODEL_VALUE,
  MODEL_VALUE_MAX_LENGTH,
  THEME_MAX_LENGTH,
  UNSUPPORTED_REQUEST,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-control.constants";
import {
  controlResponseLineSchema,
  getSettingsResponseSchema,
  listedModelRowSchema,
  listModelsResponseSchema,
  type ListedModelRow,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-control.schema";
import { CLAUDE_EFFORTS } from "@repo/core/modules/claude-code/adapters/claude-code/claude-models.constants";

export type ControlAnswer =
  | { requestId: string; ok: true; response: unknown }
  | { requestId: string; ok: false; error: string };

export interface ProbeReplies {
  listModels: unknown;
  settings: unknown;
}

export function answerOf(line: string): ControlAnswer | null {
  const parsed = controlResponseLineSchema.safeParse(jsonOf(line));
  if (!parsed.success) {
    return null;
  }
  const { response } = parsed.data;
  return response.subtype === "success"
    ? { requestId: response.request_id, ok: true, response: response.response }
    : { requestId: response.request_id, ok: false, error: response.error };
}

export function isUnsupported(error: string): boolean {
  return error.startsWith(UNSUPPORTED_REQUEST);
}

export function listingOf({
  listModels,
  settings,
}: ProbeReplies): ModelListing | null {
  const listed = listModelsResponseSchema.safeParse(listModels);
  if (!listed.success) {
    return null;
  }
  const rows = listed.data.models.flatMap((row) => {
    const read = listedModelRowSchema.safeParse(row);
    return read.success ? [read.data] : [];
  });
  const defaultRow =
    rows.find((row) => row.value === DEFAULT_MODEL_ROW) ?? null;
  return {
    models: offeredRows(rows).map(listedModelOf),
    defaultModel:
      textOrNull(appliedModelOf(settings)) ??
      textOrNull(defaultRow?.resolvedModel),
    own: ownSettingsOf(settings),
  };
}

function ownSettingsOf(settings: unknown): OwnSettings | null {
  const read = getSettingsResponseSchema.safeParse(settings);
  const sources = read.success ? (read.data.sources ?? null) : null;
  if (sources === null) {
    return null;
  }
  const own: OwnSettings = { theme: null, hooksOff: false };
  for (const { source, settings: named } of sources) {
    if (source === FLAG_SETTINGS) {
      continue;
    }
    if (typeof named.theme === "string" && named.theme !== "") {
      own.theme = named.theme.slice(0, THEME_MAX_LENGTH);
    }
    if (typeof named.disableAllHooks === "boolean") {
      own.hooksOff = named.disableAllHooks;
    }
  }
  return own;
}

function offeredRows(rows: readonly ListedModelRow[]): ListedModelRow[] {
  const seen = new Set<string>();
  const offered: ListedModelRow[] = [];
  for (const row of rows) {
    if (!isModelRow(row) || seen.has(row.value)) {
      continue;
    }
    seen.add(row.value);
    offered.push(row);
  }
  return offered.slice(0, LISTING_LIMITS.models);
}

function isModelRow({ value, displayName }: ListedModelRow): boolean {
  return (
    value !== DEFAULT_MODEL_ROW &&
    value.length <= MODEL_VALUE_MAX_LENGTH &&
    MODEL_VALUE.test(value) &&
    displayName.trim() !== ""
  );
}

function listedModelOf(row: ListedModelRow): ListedModel {
  return {
    value: row.value,
    displayName: row.displayName.slice(0, LISTING_LIMITS.displayName),
    description:
      textOrNull(row.description)?.slice(0, LISTING_LIMITS.description) ?? null,
    effortLevels: effortLevelsOf(row),
    supportsFastMode: row.supportsFastMode === true,
    disabled: row.disabled === true,
    resolvedModel:
      textOrNull(row.resolvedModel)?.slice(0, MODEL_VALUE_MAX_LENGTH) ?? null,
  };
}

function effortLevelsOf({
  supportsEffort,
  supportedEffortLevels,
}: ListedModelRow): readonly ClaudeEffort[] {
  if (supportsEffort === false) {
    return [];
  }
  if (supportedEffortLevels !== null && supportedEffortLevels !== undefined) {
    return CLAUDE_EFFORTS.filter((level) =>
      supportedEffortLevels.includes(level),
    );
  }
  return supportsEffort === true ? CLAUDE_EFFORTS : [];
}

function appliedModelOf(settings: unknown): string | null {
  const read = getSettingsResponseSchema.safeParse(settings);
  return read.success ? (read.data.applied?.model ?? null) : null;
}

function textOrNull(text: string | null | undefined): string | null {
  return text === null || text === undefined || text === "" ? null : text;
}

function jsonOf(line: string): unknown {
  try {
    const parsed: unknown = JSON.parse(line);
    return parsed;
  } catch {
    return null;
  }
}
