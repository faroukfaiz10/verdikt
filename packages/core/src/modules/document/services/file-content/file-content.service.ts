import { Injectable } from "@nestjs/common";
import { FileKindDomainService } from "@repo/core/modules/document/domain/services/file-kind/file-kind.domain-service";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";
import {
  type WorktreeFileTarget,
  WorktreeService,
} from "@repo/core/modules/worktree/worktree.service";

const MAX_BYTES = 5 * 1024 * 1024;

export interface FileBytes {
  path: string;
  bytes: Uint8Array;
  modifiedAt: Date;
}

interface ReadFile {
  path: string;
  size: number;
  modifiedAt: Date;
  bytes: Uint8Array;
  complete: boolean;
}

@Injectable()
export class FileContentService {
  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly kinds: FileKindDomainService,
  ) {}

  public async read(
    taskId: string,
    target: WorktreeFileTarget,
  ): Promise<FileContentResponseDto | null> {
    const file = await this.worktrees.readFile(taskId, {
      ...target,
      maxBytes: MAX_BYTES,
      sniffBytes: this.kinds.sniffBytes,
    });
    return file === null ? null : this.contentOf(file);
  }

  public fileOf({
    path,
    bytes,
    modifiedAt,
  }: FileBytes): Promise<FileContentResponseDto> {
    const complete = bytes.length <= MAX_BYTES;
    return this.contentOf({
      path,
      size: bytes.length,
      modifiedAt,
      bytes: complete ? bytes : bytes.subarray(0, this.kinds.sniffBytes),
      complete,
    });
  }

  private async contentOf(file: ReadFile): Promise<FileContentResponseDto> {
    const kind = this.kinds.of(
      file.path,
      file.bytes.subarray(0, this.kinds.sniffBytes),
    );
    const known = {
      size: file.size,
      modifiedAt: file.modifiedAt.toISOString(),
    };
    if (!file.complete) {
      return { kind, ...known, ...this.unread(), tooLarge: true };
    }
    const content = kind === "other" ? null : this.kinds.text(file.bytes);
    if (content === null) {
      return { kind: "other", ...known, ...this.unread(), tooLarge: false };
    }
    return {
      kind,
      ...known,
      content,
      fingerprint: await this.fingerprintOf(file.bytes),
      tooLarge: false,
    };
  }

  private unread(): { content: null; fingerprint: null } {
    return { content: null, fingerprint: null };
  }

  private async fingerprintOf(bytes: Uint8Array): Promise<string> {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      Uint8Array.from(bytes),
    );
    return Buffer.from(digest).toString("hex");
  }
}
