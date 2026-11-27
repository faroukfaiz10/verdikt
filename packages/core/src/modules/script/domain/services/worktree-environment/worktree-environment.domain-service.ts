import { Injectable } from "@nestjs/common";

export interface WorktreeEnvironmentInput {
  base: number;
}

@Injectable()
export class WorktreeEnvironmentDomainService {
  public environmentOf({
    base,
  }: WorktreeEnvironmentInput): Record<string, string> {
    return { VERDIKT_PORT: String(base) };
  }
}
