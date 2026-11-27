import { randomUUID } from "node:crypto";
import {
  chmod,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";

import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { WRITING_SUFFIX } from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.constants";
import type {
  MemberDocumentCopiesPort,
  MemberDocumentCopyPlace,
  MemberDocumentCopyTask,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.port";
import {
  copyFileOf,
  taskFolderOf,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copy-path.mapper";

const DIRECTORY_MODE = 0o755;

const COPY_MODE = 0o444;

const PATH_FAILURES = [
  "ENAMETOOLONG",
  "ENOTDIR",
  "EEXIST",
  "EISDIR",
  "ENOTEMPTY",
  "EINVAL",
];

function hasCode(error: unknown, ...codes: string[]): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    codes.includes(error.code)
  );
}

export interface NodeMemberDocumentCopiesOptions {
  root: string;
  legacyFolder: string | null;
  logger: Pick<LoggerPort, "warn">;
}

export class NodeMemberDocumentCopiesAdapter implements MemberDocumentCopiesPort {
  readonly #root: string;
  readonly #legacyFolder: string | null;
  readonly #logger: Pick<LoggerPort, "warn">;
  #used = false;

  public constructor({
    root,
    legacyFolder,
    logger,
  }: NodeMemberDocumentCopiesOptions) {
    this.#root = root;
    this.#legacyFolder = legacyFolder;
    this.#logger = logger;
  }

  public async read(
    place: MemberDocumentCopyPlace,
  ): Promise<Uint8Array | null> {
    const file = this.fileOf(place);
    try {
      return new Uint8Array(await readFile(file));
    } catch (error) {
      if (hasCode(error, "ENOENT", "ENOTDIR")) {
        return null;
      }
      throw error;
    }
  }

  public async write(
    place: MemberDocumentCopyPlace,
    bytes: Uint8Array,
  ): Promise<void> {
    const file = this.fileOf(place);
    try {
      await this.writeAside(file, bytes);
    } catch (error) {
      if (hasCode(error, ...PATH_FAILURES) && error instanceof Error) {
        throw new ArgumentInvalidException(
          "a member document copy cannot be written at its path",
          { cause: error },
        );
      }
      throw error;
    }
  }

  private async writeAside(file: string, bytes: Uint8Array): Promise<void> {
    await mkdir(dirname(file), { recursive: true, mode: DIRECTORY_MODE });
    const writing = `${file}.${randomUUID()}${WRITING_SUFFIX}`;
    try {
      await writeFile(writing, bytes, { mode: COPY_MODE });
      await chmod(writing, COPY_MODE);
      await rename(writing, file);
    } finally {
      await rm(writing, { force: true });
    }
  }

  public async pathOf(place: MemberDocumentCopyPlace): Promise<string | null> {
    const file = this.fileOf(place);
    const stats = await stat(file).catch((error: unknown) => {
      if (hasCode(error, "ENOENT", "ENOTDIR")) {
        return null;
      }
      throw error;
    });
    return stats?.isFile() === true ? file : null;
  }

  public async remove(place: MemberDocumentCopyPlace): Promise<void> {
    const file = this.fileOf(place);
    await rm(file, { force: true });
  }

  public async removeTask(task: MemberDocumentCopyTask): Promise<void> {
    const folder = taskFolderOf(this.#root, task);
    this.firstUse();
    await rm(folder, { recursive: true, force: true });
    await rmdir(dirname(folder)).catch((error: unknown) => {
      if (!hasCode(error, "ENOENT", "ENOTEMPTY", "EEXIST")) {
        throw error;
      }
    });
  }

  public async kept(): Promise<MemberDocumentCopyTask[]> {
    this.firstUse();
    const organisations = await this.directoriesIn(this.#root);
    const tasks = await Promise.all(
      organisations.map(async (orgId) =>
        (await this.directoriesIn(join(this.#root, orgId))).map((taskId) => ({
          orgId,
          taskId,
        })),
      ),
    );
    return tasks.flat();
  }

  private async directoriesIn(folder: string): Promise<string[]> {
    try {
      const entries = await readdir(folder, { withFileTypes: true });
      return entries
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name);
    } catch (error) {
      if (hasCode(error, "ENOENT", "ENOTDIR")) {
        return [];
      }
      throw error;
    }
  }

  private fileOf(place: MemberDocumentCopyPlace): string {
    const file = copyFileOf(this.#root, place);
    this.firstUse();
    return file;
  }

  private firstUse(): void {
    if (this.#used) {
      return;
    }
    this.#used = true;
    const legacyFolder = this.#legacyFolder;
    if (legacyFolder === null) {
      return;
    }
    void rm(legacyFolder, { recursive: true, force: true }).catch(
      (error: unknown) => {
        this.#logger.warn(
          "the former member documents folder could not be removed",
          {
            err: error,
          },
        );
      },
    );
  }
}
