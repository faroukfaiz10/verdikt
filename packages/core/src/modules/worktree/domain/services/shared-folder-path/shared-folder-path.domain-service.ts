import { Injectable } from "@nestjs/common";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { documentPathRefusal } from "@repo/server-contract/document-path";

const PROBE = "probe.md";

export interface SharedFolderPaths {
  folder: string;
  paths: readonly string[];
}

@Injectable()
export class SharedFolderPathDomainService {
  public refuseOutsideTheFolder({ folder, paths }: SharedFolderPaths): void {
    if (
      folder.includes("/") ||
      documentPathRefusal(`${folder}/${PROBE}`) !== null
    ) {
      throw new ArgumentInvalidException(
        "the shared folder is not one segment",
      );
    }
    for (const path of paths) {
      const refusal = documentPathRefusal(`${folder}/${path}`);
      if (refusal !== null) {
        throw new ArgumentInvalidException(
          `a shared folder path is refused: ${refusal}`,
        );
      }
    }
  }
}
