import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { CqrsModule } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import type { FakeClockAdapter } from "@repo/core/modules/clock/adapters/clock/fake-clock.adapter";
import {
  CONVERSATION_FILE_PORT,
  type FileSpan,
} from "@repo/core/modules/conversation-upload/adapters/conversation-file/conversation-file.port";
import { InMemoryConversationFileAdapter } from "@repo/core/modules/conversation-upload/adapters/conversation-file/in-memory-conversation-file.adapter";
import { CoreConversationUploadModule } from "@repo/core/modules/conversation-upload/conversation-upload.module";
import {
  CONVERSATION_UPLOAD_REPOSITORY,
  type ConversationUploadRepositoryPort,
} from "@repo/core/modules/conversation-upload/database/conversation-upload/conversation-upload.repository.port";
import type { ConversationUploadAggregate } from "@repo/core/modules/conversation-upload/domain/conversation-upload/conversation-upload.aggregate";
import { ConversationUploadService } from "@repo/core/modules/conversation-upload/services/conversation-upload/conversation-upload.service";
import { SqliteDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/sqlite-database-dialect.adapter";
import type { FakeLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/fake-logger.adapter";
import { CoreSecretStoreModule } from "@repo/core/modules/secret-store/secret-store.module";
import type { FakeServerScriptInput } from "@repo/core/modules/server/adapters/server-api/fake-server-api.schema";
import {
  type ConversationChunkUpload,
  type PutConversationChunkRefusal,
  SERVER_API_PORT,
  type ServerAnswer,
  type SessionKey,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import { ServerCheckedEvent } from "@repo/core/modules/server/domain/server/server-checked.event";
import { CoreServerModule } from "@repo/core/modules/server/server.module";
import { ServerService } from "@repo/core/modules/server/server.service";
import { ConversationKeptEvent } from "@repo/core/modules/session/domain/session/conversation-kept.event";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  RecordingServer,
  withoutComputerName,
} from "@repo/core/test-utils/server-testing";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";

export const MIB = 1024 * 1024;

export const UPLOAD_TASK = "0190a3c2-7b1e-7c00-8000-0000000000d1";

export const UPLOAD_SESSION = "0190a3c2-7b1e-7c00-9000-0000000000b1";

export const UPLOAD_CONVERSATION = "4b1f6c1e-2c4d-4e5f-8a9b-0c1d2e3f4a5b";

export const UPLOAD_FILE = "/conversations/4b1f6c1e.jsonl";

const ACCOUNTS = [
  { email: "alex@northwind.dev", password: "correct-horse", role: "member" },
  { email: "sam@northwind.dev", password: "battery-staple", role: "member" },
] as const;

const SCRIPT: FakeServerScriptInput = {
  answers: "ok",
  organisation: "Northwind",
  release: "0.1.0",
  protocol: 1,
  appFloor: { protocol: 1, release: "0.1.0" },
  features: ["conversations"],
  accounts: [...ACCOUNTS],
};

type ChunkAnswer = ServerAnswer<null, PutConversationChunkRefusal>;

export class ChunkServer extends RecordingServer {
  public readonly chunks: ConversationChunkUpload[] = [];
  public readonly answers = new Map<number, ChunkAnswer>();
  public mostInFlight = 0;
  private inFlight = 0;
  private gate: Promise<void> | null = null;

  public holdChunk(): () => void {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    this.gate = promise;
    return () => resolve(undefined);
  }

  public override async putConversationChunk(
    session: SessionKey,
    chunk: ConversationChunkUpload,
  ): Promise<ChunkAnswer> {
    const index = this.chunks.push(chunk) - 1;
    this.inFlight += 1;
    this.mostInFlight = Math.max(this.mostInFlight, this.inFlight);
    try {
      const gate = this.gate;
      this.gate = null;
      await gate;
      return (
        this.answers.get(index) ??
        (await super.putConversationChunk(session, chunk))
      );
    } finally {
      this.inFlight -= 1;
    }
  }
}

export class SizedConversationFile extends InMemoryConversationFileAdapter {
  public sizes = 0;
  private readonly pretended = new Map<string, number>();
  private readonly unreadable = new Map<string, Error>();
  private readonly cut = new Set<string>();

  public pretend(file: string, size: number): void {
    this.pretended.set(file, size);
  }

  public refuse(file: string, error: Error): void {
    this.unreadable.set(file, error);
  }

  public readShort(file: string): void {
    this.cut.add(file);
  }

  public override size(file: string): Promise<number | null> {
    this.sizes += 1;
    const error = this.unreadable.get(file);
    if (error !== undefined) {
      return Promise.reject(error);
    }
    const pretended = this.pretended.get(file);
    return pretended === undefined
      ? super.size(file)
      : Promise.resolve(pretended);
  }

  public override async read(
    file: string,
    span: FileSpan,
  ): Promise<Uint8Array> {
    const bytes = await super.read(file, span);
    return this.cut.has(file) ? bytes.subarray(0, bytes.length - 1) : bytes;
  }
}

export function bytesOf(length: number, seed = 0): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    bytes[index] = (index * 31 + seed) % 251;
  }
  return bytes;
}

export interface UploadBed {
  module: TestingModule;
  logger: FakeLoggerAdapter;
  clock: FakeClockAdapter;
  repository: ConversationUploadRepositoryPort;
  server: ServerService;
  api: ChunkServer;
  files: SizedConversationFile;
  uploads: ConversationUploadService;
  rows: () => Promise<ConversationUploadAggregate[]>;
  script: (changes: Partial<FakeServerScriptInput>) => Promise<void>;
  connect: (email?: string) => Promise<void>;
  kept: (file?: string, conversationId?: string) => Promise<void>;
  settle: () => Promise<void>;
}

export async function writeUploadScript(
  directory: string,
  changes: Partial<FakeServerScriptInput> = {},
): Promise<void> {
  await writeFile(
    join(directory, "test-server.json"),
    JSON.stringify({ ...SCRIPT, ...changes }),
  );
}

export async function bootUploads({
  directory,
  api,
  files,
}: {
  directory: string;
  api?: ChunkServer;
  files?: SizedConversationFile;
}): Promise<UploadBed> {
  const scriptFile = join(directory, "test-server.json");
  const server = api ?? new ChunkServer(scriptFile);
  const conversationFiles = files ?? new SizedConversationFile();
  const { module, logger, clock } = await createCoreTestingModule({
    dialect: new SqliteDatabaseDialectAdapter({
      filename: join(directory, "app.db"),
    }),
    migrations: sqliteMigrations,
    env: {
      VERDIKT_HOST_ADAPTERS: "native",
      VERDIKT_APP_VERSION: "0.1.0",
      VERDIKT_DB_PATH: join(directory, "app.db"),
    },
    imports: [
      CqrsModule.forRoot(),
      CoreSecretStoreModule.forRoot({
        cipher: {
          encrypt: (plain: string) => Promise.resolve(plain),
          decrypt: (cipher: string) => Promise.resolve(cipher),
        },
      }),
      CoreServerModule.forRoot({ scriptFile }),
      CoreConversationUploadModule,
    ],
    overrides: [
      { provide: SERVER_API_PORT, useValue: server },
      { provide: CONVERSATION_FILE_PORT, useValue: conversationFiles },
      ...withoutComputerName(),
    ],
  });
  await module.init();
  const uploads = module.get(ConversationUploadService);
  const service = module.get(ServerService);
  const settle = () => uploads.handle(new ServerCheckedEvent());
  const repository = module.get<symbol, ConversationUploadRepositoryPort>(
    CONVERSATION_UPLOAD_REPOSITORY,
  );
  return {
    module,
    logger,
    clock,
    repository,
    server: service,
    api: server,
    files: conversationFiles,
    uploads,
    rows: () => repository.findAll(),
    script: (changes) => writeUploadScript(directory, changes),
    connect: async (email = "alex@northwind.dev") => {
      const account = ACCOUNTS.find((each) => each.email === email);
      await service.connect({
        server: "https://verdikt.northwind.dev",
        email,
        password: account?.password ?? "",
      });
      await service.check();
      await settle();
    },
    kept: (file = UPLOAD_FILE, conversationId = UPLOAD_CONVERSATION) =>
      uploads.handle(
        new ConversationKeptEvent(
          UPLOAD_TASK,
          UPLOAD_SESSION,
          conversationId,
          file,
        ),
      ),
    settle,
  };
}
