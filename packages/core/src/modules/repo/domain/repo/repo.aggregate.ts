import { Entity } from "@repo/core/libs/ddd/entity.base";

export interface RepoProps {
  root: string;
  name: string;
}

export interface AddRepoInput {
  id: string;
  root: string;
  at: Date;
}

function lastFolder(root: string): string {
  const folders = root.split("/").filter((folder) => folder !== "");
  return folders.at(-1) ?? root;
}

export class RepoAggregate extends Entity<RepoProps> {
  public static add({ id, root, at }: AddRepoInput): RepoAggregate {
    return new RepoAggregate({
      id,
      props: { root, name: lastFolder(root) },
      createdAt: at,
      updatedAt: at,
    });
  }

  public get root(): string {
    return this.props.root;
  }

  public get name(): string {
    return this.props.name;
  }
}
