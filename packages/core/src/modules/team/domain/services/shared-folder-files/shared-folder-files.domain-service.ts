import { Injectable } from "@nestjs/common";

const TASK_FOLDER_DOCUMENT = /^\.verdikt\/tasks\/[^/]+\/(?<name>[^/]+)$/u;

const ADDED_FILES = "repo";

@Injectable()
export class SharedFolderFilesDomainService {
  public copyOf(path: string): string {
    const name = TASK_FOLDER_DOCUMENT.exec(path)?.groups?.name ?? null;
    return name ?? `${ADDED_FILES}/${path}`;
  }
}
