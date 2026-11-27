import { createWriteStream, type WriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import type { ZipFile } from "yazl";

export interface ZipStream {
  add(path: string, bytes: Uint8Array): Promise<void>;
  finish(): Promise<void>;
  destroy(): Promise<void>;
}

class YazlStream implements ZipStream {
  private failure: unknown = null;
  private readonly waiting = new Set<(error: unknown) => void>();
  private readonly written: Promise<unknown>;

  public constructor(
    private readonly zip: ZipFile,
    private readonly output: WriteStream,
  ) {
    zip.on("error", (error: unknown) => {
      this.fail(error);
    });
    this.written = pipeline(zip.outputStream, output).then(
      () => null,
      (error: unknown) => {
        this.fail(error);
        return error;
      },
    );
  }

  public add(path: string, bytes: Uint8Array): Promise<void> {
    if (this.failure !== null) {
      return Promise.reject(this.asError(this.failure));
    }
    const content = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
    return new Promise((resolve, reject) => {
      this.waiting.add(reject);
      this.zip.addReadStreamLazy(path, { size: content.length }, (give) => {
        this.waiting.delete(reject);
        resolve();
        give(null, Readable.from([content]));
      });
    });
  }

  public async finish(): Promise<void> {
    this.zip.end();
    const error = await this.written;
    if (error !== null) {
      throw this.asError(error);
    }
  }

  public async destroy(): Promise<void> {
    this.output.destroy();
    await this.written;
  }

  private fail(error: unknown): void {
    if (this.failure !== null) {
      return;
    }
    this.failure = error;
    for (const reject of this.waiting) {
      reject(error);
    }
    this.waiting.clear();
    this.output.destroy(this.asError(error));
  }

  private asError(error: unknown): Error {
    return error instanceof Error
      ? error
      : new Error("the zip could not be written", { cause: error });
  }
}

export class YazlClient {
  private loaded: Promise<typeof ZipFile> | null = null;

  public async stream(file: string): Promise<ZipStream> {
    const Zip = await this.zipFile();
    return new YazlStream(new Zip(), createWriteStream(file, { flags: "wx" }));
  }

  private zipFile(): Promise<typeof ZipFile> {
    this.loaded ??= import("yazl").then(
      ({ ZipFile: Zip }) => Zip,
      (error: unknown) => {
        this.loaded = null;
        throw error;
      },
    );
    return this.loaded;
  }
}
