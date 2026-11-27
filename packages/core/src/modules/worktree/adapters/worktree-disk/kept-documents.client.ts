import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";

import {
  ASIDE_SUFFIX,
  firstOfEachPath,
  IGNORE_EVERYTHING,
  KEPT_FILES,
  KEPT_MANIFEST,
  type KeptManifest,
  keptPathSchema,
  keptPathsOf,
  keptTaskIdSchema,
  leftCopiesOf,
  STAGED_SUFFIX,
  TASKS_IGNORE,
  TASKS_PREFIX,
} from "@repo/core/modules/worktree/adapters/worktree-disk/kept-documents.schema";
import type {
  KeepDocumentsInput,
  KeptDocumentReadInput,
  KeptDocuments,
  PutBackDocuments,
  PutBackDocumentsInput,
  PutBackFilesInput,
  SkippedDocument,
  SkippedReason,
} from "@repo/core/modules/worktree/adapters/worktree-disk/worktree-disk.port";

const REPLACED_CODES: ReadonlySet<unknown> = new Set(["ENOTEMPTY", "EEXIST"]);

interface Collected {
  kept: Map<string, Uint8Array>;
  skipped: SkippedDocument[];
}

interface PlacedEntry {
  path: string;
  content: () => Promise<Uint8Array | string>;
}

function codeOf(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : null;
}

function readFailureOf(error: unknown): SkippedReason {
  const code = codeOf(error);
  if (code === "ENOENT") {
    return "missing";
  }
  return code === "ELOOP" ? "outside" : "unreadable";
}

function isInside(root: string, real: string): boolean {
  return real === root || real.startsWith(root + sep);
}

export class KeptDocumentsClient {
  public constructor(private readonly root: string) {}

  public async keep({
    worktree,
    taskId,
    paths,
  }: KeepDocumentsInput): Promise<KeptDocuments> {
    const target = await this.ready(taskId);
    const collected = await this.collect(worktree, paths);
    const kept = [...collected.kept.keys()].toSorted();
    if (kept.length === 0) {
      return { kept, skipped: collected.skipped };
    }
    const staged = join(this.root, `${taskId}.${randomUUID()}${STAGED_SUFFIX}`);
    try {
      for (const path of kept) {
        const copy = join(staged, KEPT_FILES, path);
        await mkdir(dirname(copy), { recursive: true });
        await writeFile(copy, collected.kept.get(path) ?? new Uint8Array());
      }
      const manifest: KeptManifest = { version: 1, paths: kept };
      await writeFile(join(staged, KEPT_MANIFEST), JSON.stringify(manifest));
      await this.replace({ staged, target, taskId });
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
    return { kept, skipped: collected.skipped };
  }

  public async list(taskId: string): Promise<string[] | null> {
    const copy = await this.copyOf(taskId);
    return copy === null ? null : this.manifestOf(copy);
  }

  public async read({
    taskId,
    path,
    maxBytes,
  }: KeptDocumentReadInput): Promise<Uint8Array | null> {
    const copy = await this.copyOf(taskId);
    const listed = copy === null ? null : await this.manifestOf(copy);
    if (copy === null || listed?.includes(path) !== true) {
      return null;
    }
    const files = join(copy, KEPT_FILES);
    const file = join(files, path);
    const stats = await lstat(file).catch(() => null);
    if (stats === null || stats.size > maxBytes) {
      return null;
    }
    const bytes = await this.readRegular({
      root: await realpath(files),
      path: file,
    });
    return bytes instanceof Uint8Array && bytes.byteLength <= maxBytes
      ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      : null;
  }

  public async putBack({
    worktree,
    taskId,
  }: PutBackDocumentsInput): Promise<PutBackDocuments | null> {
    const target = this.targetOf(taskId);
    await this.recover(taskId);
    const paths = await this.manifestOf(target);
    if (paths === null) {
      return null;
    }
    return this.place(
      await realpath(worktree),
      paths.map((path) => ({
        path,
        content: () => readFile(join(target, KEPT_FILES, path)),
      })),
    );
  }

  public async putBackFiles({
    worktree,
    files,
  }: PutBackFilesInput): Promise<PutBackDocuments> {
    return this.place(
      await realpath(worktree),
      firstOfEachPath(files).map(({ path, content }) => ({
        path,
        content: () => Promise.resolve(content),
      })),
    );
  }

  private async place(
    root: string,
    entries: readonly PlacedEntry[],
  ): Promise<PutBackDocuments> {
    if (entries.some(({ path }) => path.startsWith(TASKS_PREFIX))) {
      await this.writeNew(root, {
        path: TASKS_IGNORE,
        content: () => Promise.resolve(IGNORE_EVERYTHING),
      });
    }
    const placed: PutBackDocuments = { putBack: [], alreadyThere: [] };
    for (const entry of entries) {
      const written = await this.writeNew(root, entry);
      if (written === "written" || written === "there") {
        placed[written === "written" ? "putBack" : "alreadyThere"].push(
          entry.path,
        );
      }
    }
    return placed;
  }

  private targetOf(taskId: string): string {
    if (!keptTaskIdSchema.safeParse(taskId).success) {
      throw new Error(`${JSON.stringify(taskId)} is not a task id`);
    }
    return join(this.root, taskId);
  }

  private async ready(taskId: string): Promise<string> {
    const target = this.targetOf(taskId);
    await mkdir(this.root, { recursive: true });
    await this.recover(taskId);
    const left = await this.leftOf(taskId);
    for (const name of [...left.tmp, ...left.old]) {
      await rm(join(this.root, name), { recursive: true, force: true });
    }
    return target;
  }

  private async leftOf(
    taskId: string,
  ): Promise<{ tmp: string[]; old: string[] }> {
    const names = await readdir(this.root).catch((error: unknown) => {
      if (codeOf(error) === "ENOENT") {
        return [];
      }
      throw error;
    });
    return leftCopiesOf(taskId, names);
  }

  private async recover(taskId: string): Promise<void> {
    const target = this.targetOf(taskId);
    const copy = await this.copyOf(taskId);
    if (copy !== null && copy !== target) {
      await rename(copy, target);
    }
  }

  private async copyOf(taskId: string): Promise<string | null> {
    const target = this.targetOf(taskId);
    if ((await this.entryAt(target)) !== null) {
      return target;
    }
    const { old } = await this.leftOf(taskId);
    const [aside] = old;
    return old.length === 1 && aside !== undefined
      ? join(this.root, aside)
      : null;
  }

  private async replace({
    staged,
    target,
    taskId,
  }: {
    staged: string;
    target: string;
    taskId: string;
  }): Promise<void> {
    try {
      await rename(staged, target);
      return;
    } catch (error) {
      if (!REPLACED_CODES.has(codeOf(error))) {
        throw error;
      }
    }
    const aside = join(this.root, `${taskId}.${randomUUID()}${ASIDE_SUFFIX}`);
    await rename(target, aside);
    await rename(staged, target);
    await rm(aside, { recursive: true, force: true });
  }

  private async manifestOf(target: string): Promise<string[] | null> {
    let text: string;
    try {
      text = await readFile(join(target, KEPT_MANIFEST), "utf8");
    } catch (error) {
      if (codeOf(error) === "ENOENT") {
        return null;
      }
      throw error;
    }
    const paths = keptPathsOf(text);
    for (const path of paths ?? []) {
      if ((await this.entryAt(join(target, KEPT_FILES, path))) !== "file") {
        return null;
      }
    }
    return paths;
  }

  private async collect(
    worktree: string,
    paths: readonly string[],
  ): Promise<Collected> {
    const collected: Collected = { kept: new Map(), skipped: [] };
    const root = await realpath(worktree).then(
      (real) => ({ real, reason: null }),
      (error: unknown) => ({ real: null, reason: readFailureOf(error) }),
    );
    for (const path of paths) {
      const parsed = keptPathSchema.safeParse(path);
      if (!parsed.success) {
        collected.skipped.push({ path, reason: "outside" });
      } else if (root.real === null) {
        collected.skipped.push({ path, reason: root.reason });
      } else {
        await this.collectAt({ root: root.real, path: parsed.data, collected });
      }
    }
    return collected;
  }

  private async collectAt({
    root,
    path,
    collected,
  }: {
    root: string;
    path: string;
    collected: Collected;
  }): Promise<void> {
    const full = join(root, path);
    const entry = await this.entryAt(full);
    if (entry === null) {
      collected.skipped.push({ path, reason: "missing" });
      return;
    }
    const parent = await realpath(dirname(full)).catch(() => null);
    if (parent === null || !isInside(root, parent)) {
      collected.skipped.push({ path, reason: "outside" });
      return;
    }
    if (entry === "folder") {
      await this.collectFolder({ root, path, collected });
      return;
    }
    const read =
      entry === "file"
        ? await this.readRegular({ root, path: full })
        : "outside";
    if (read instanceof Uint8Array) {
      collected.kept.set(path, read);
    } else {
      collected.skipped.push({ path, reason: read });
    }
  }

  private async collectFolder({
    root,
    path,
    collected,
  }: {
    root: string;
    path: string;
    collected: Collected;
  }): Promise<void> {
    const names = await readdir(join(root, path)).catch(() => null);
    if (names === null) {
      collected.skipped.push({ path, reason: "unreadable" });
      return;
    }
    if (names.length === 0) {
      collected.skipped.push({ path, reason: "missing" });
      return;
    }
    for (const name of names.toSorted()) {
      await this.collectAt({ root, path: `${path}/${name}`, collected });
    }
  }

  private async entryAt(
    path: string,
  ): Promise<"file" | "folder" | "other" | null> {
    try {
      const stats = await lstat(path);
      if (stats.isDirectory()) {
        return "folder";
      }
      return stats.isFile() ? "file" : "other";
    } catch {
      return null;
    }
  }

  private async readRegular({
    root,
    path,
  }: {
    root: string;
    path: string;
  }): Promise<Uint8Array | SkippedReason> {
    try {
      const handle = await open(
        path,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      try {
        const [opened, checked, real] = await Promise.all([
          handle.stat(),
          lstat(path),
          realpath(path),
        ]);
        const same = opened.dev === checked.dev && opened.ino === checked.ino;
        return opened.isFile() && same && isInside(root, real)
          ? await handle.readFile()
          : "outside";
      } finally {
        await handle.close();
      }
    } catch (error) {
      return readFailureOf(error);
    }
  }

  private async writeNew(
    root: string,
    { path, content }: PlacedEntry,
  ): Promise<"written" | "there" | "refused" | "failed"> {
    try {
      const parent = await this.parentInside(root, dirname(path));
      if (parent === null) {
        return "refused";
      }
      const file = join(parent, basename(path));
      try {
        await writeFile(file, await content(), { flag: "wx" });
      } catch (error) {
        if (codeOf(error) === "EEXIST") {
          return "there";
        }
        throw error;
      }
      const real = await realpath(file).catch(() => null);
      return real !== null && isInside(root, real) ? "written" : "refused";
    } catch {
      return "failed";
    }
  }

  private async parentInside(
    root: string,
    folder: string,
  ): Promise<string | null> {
    let at = root;
    for (const name of folder === "." ? [] : folder.split("/")) {
      const next = join(at, name);
      if ((await this.entryAt(next)) === null) {
        await mkdir(next).catch((error: unknown) => {
          if (codeOf(error) !== "EEXIST") {
            throw error;
          }
        });
      }
      const real = await realpath(next).catch(() => null);
      if (
        real === null ||
        !isInside(root, real) ||
        (await this.entryAt(real)) !== "folder"
      ) {
        return null;
      }
      at = real;
    }
    return at;
  }
}
