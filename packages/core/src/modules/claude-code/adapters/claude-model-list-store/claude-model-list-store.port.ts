import type {
  FoundInstallation,
  ModelListing,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-code.types";

export const CLAUDE_MODEL_LIST_STORE_PORT = Symbol(
  "CLAUDE_MODEL_LIST_STORE_PORT",
);

export interface KeptModelList {
  readAt: Date;
  claude: FoundInstallation;
  listing: ModelListing;
}

export interface ClaudeModelListStorePort {
  read(): Promise<KeptModelList | null>;
  write(list: KeptModelList): Promise<void>;
  clear(): Promise<void>;
}
