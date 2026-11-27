import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { MemberDirectoryAggregate } from "@repo/core/modules/server/domain/member-directory/member-directory.aggregate";

export const MEMBER_DIRECTORY_REPOSITORY = Symbol(
  "MEMBER_DIRECTORY_REPOSITORY",
);

export interface MemberDirectoryRepositoryPort extends RepositoryPort<MemberDirectoryAggregate> {}
