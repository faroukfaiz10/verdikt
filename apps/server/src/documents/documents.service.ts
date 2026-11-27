import { Inject, Injectable } from "@nestjs/common";

import {
  BLOB_STORE_PORT,
  type BlobStorePort,
} from "~/documents/adapters/blob-store/blob-store.port";
import { blobKeyOf } from "~/documents/domain/document/blob-key";

export interface HeldBlob {
  organizationId: string;
  hash: string;
}

@Injectable()
export class DocumentsService {
  public constructor(
    @Inject(BLOB_STORE_PORT) private readonly blobs: BlobStorePort,
  ) {}

  public hasBlob({ organizationId, hash }: HeldBlob): Promise<boolean> {
    return this.blobs.has(blobKeyOf(organizationId, hash));
  }

  public ensureBlobStore(): Promise<void> {
    return this.blobs.ensureWritable();
  }
}
