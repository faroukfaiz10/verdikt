import { Injectable } from "@nestjs/common";

export interface ConversationFolders {
  conversationId: string;
  projectsFolders: readonly string[];
}

const SEPARATOR = "/";
const CONVERSATION_EXTENSION = ".jsonl";

function partsOf(path: string): string[] {
  return path.split(SEPARATOR);
}

function isPlain(part: string): boolean {
  return part !== "" && part !== "." && part !== "..";
}

@Injectable()
export class ConversationFileDomainService {
  public accepts(file: string, among: ConversationFolders): boolean {
    if (!file.startsWith(SEPARATOR) || !partsOf(file).slice(1).every(isPlain)) {
      return false;
    }
    return among.projectsFolders.some((folder) =>
      this.isInside(file, { folder, conversationId: among.conversationId }),
    );
  }

  private isInside(
    file: string,
    { folder, conversationId }: { folder: string; conversationId: string },
  ): boolean {
    const prefix = folder.endsWith(SEPARATOR)
      ? folder
      : `${folder}${SEPARATOR}`;
    if (!file.startsWith(prefix)) {
      return false;
    }
    const inside = partsOf(file.slice(prefix.length));
    return (
      inside.length === 2 &&
      inside[1] === `${conversationId}${CONVERSATION_EXTENSION}`
    );
  }
}
