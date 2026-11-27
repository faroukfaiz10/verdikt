import { Injectable } from "@nestjs/common";

const ARCHIVE_PREFIX = "verdikt-export-";
const ARCHIVE_EXTENSION = ".zip";
const FIRST_COPY = 2;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

@Injectable()
export class ExportNameDomainService {
  public archiveName(at: Date): string {
    const day = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
    return `${ARCHIVE_PREFIX}${day}${ARCHIVE_EXTENSION}`;
  }

  public copyOf(name: string, copy: number): string {
    if (copy < FIRST_COPY) {
      return name;
    }
    const dot = name.lastIndexOf(".");
    const stem = dot > name.lastIndexOf("/") + 1 ? dot : name.length;
    return `${name.slice(0, stem)}-${copy}${name.slice(stem)}`;
  }

  public freeName(name: string, taken: Set<string>): string {
    let free = name;
    for (let copy = FIRST_COPY; taken.has(free.toLowerCase()); copy += 1) {
      free = this.copyOf(name, copy);
    }
    taken.add(free.toLowerCase());
    return free;
  }
}
