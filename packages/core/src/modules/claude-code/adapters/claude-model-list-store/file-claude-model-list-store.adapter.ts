import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type {
  ClaudeModelListStorePort,
  KeptModelList,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/claude-model-list-store.port";
import {
  type KeptModelListFile,
  keptModelListFileSchema,
  MODEL_LIST_FILE_VERSION,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/claude-model-list-store.schema";

export const MODEL_LIST_FILE_LIMIT_BYTES = 256 * 1024;

export interface FileClaudeModelListStoreOptions {
  path: string;
}

function fileOf({ readAt, claude, listing }: KeptModelList): KeptModelListFile {
  return {
    version: MODEL_LIST_FILE_VERSION,
    readAt: readAt.toISOString(),
    claude: { path: claude.path, version: claude.version },
    defaultModel: listing.defaultModel,
    own:
      listing.own === null
        ? null
        : { theme: listing.own.theme, hooksOff: listing.own.hooksOff },
    models: listing.models.map((model) => ({
      value: model.value,
      displayName: model.displayName,
      description: model.description,
      effortLevels: [...model.effortLevels],
      supportsFastMode: model.supportsFastMode,
      disabled: model.disabled,
      resolvedModel: model.resolvedModel,
    })),
  };
}

function keptOf(file: KeptModelListFile): KeptModelList {
  return {
    readAt: new Date(file.readAt),
    claude: { path: file.claude.path, version: file.claude.version },
    listing: {
      models: file.models,
      defaultModel: file.defaultModel,
      own: file.own,
    },
  };
}

function jsonOf(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return null;
  }
}

export class FileClaudeModelListStoreAdapter implements ClaudeModelListStorePort {
  private writing: Promise<unknown> = Promise.resolve();

  public constructor(
    private readonly options: FileClaudeModelListStoreOptions,
  ) {}

  public async read(): Promise<KeptModelList | null> {
    const text = await this.text();
    if (text === null) {
      return null;
    }
    const parsed = keptModelListFileSchema.safeParse(jsonOf(text));
    return parsed.success ? keptOf(parsed.data) : null;
  }

  public write(list: KeptModelList): Promise<void> {
    return this.inTurn(async () => {
      const { path } = this.options;
      await mkdir(dirname(path), { recursive: true });
      const temporary = `${path}.${String(process.pid)}.tmp`;
      await writeFile(temporary, JSON.stringify(fileOf(list)));
      await rename(temporary, path);
    });
  }

  public clear(): Promise<void> {
    return this.inTurn(() => rm(this.options.path, { force: true }));
  }

  private inTurn(step: () => Promise<void>): Promise<void> {
    const done = this.writing.then(step);
    this.writing = done.catch(() => null);
    return done;
  }

  private async text(): Promise<string | null> {
    try {
      const { size } = await stat(this.options.path);
      if (size > MODEL_LIST_FILE_LIMIT_BYTES) {
        return null;
      }
      return await readFile(this.options.path, "utf8");
    } catch {
      return null;
    }
  }
}
