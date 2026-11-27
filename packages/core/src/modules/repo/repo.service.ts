import { Inject, Injectable } from "@nestjs/common";
import {
  REPO_REPOSITORY,
  type RepoRepositoryPort,
} from "@repo/core/modules/repo/database/repo/repo.repository.port";
import { RepoGoneException } from "@repo/core/modules/repo/domain/repo/repo.exceptions";

export interface RepoView {
  id: string;
  root: string;
  name: string;
}

@Injectable()
export class RepoService {
  public constructor(
    @Inject(REPO_REPOSITORY) private readonly repos: RepoRepositoryPort,
  ) {}

  public async get(id: string): Promise<RepoView> {
    const repo = await this.repos.getById(id);
    if (repo === null) {
      throw new RepoGoneException("no repo has this id", {
        metadata: { id },
      });
    }
    return { id: repo.id, root: repo.root, name: repo.name };
  }

  public async all(): Promise<RepoView[]> {
    const repos = await this.repos.findAll();
    return repos.map((repo) => ({
      id: repo.id,
      root: repo.root,
      name: repo.name,
    }));
  }
}
