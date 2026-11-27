import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";

export const SHARED_FOLDER_REPOSITORY = Symbol("SHARED_FOLDER_REPOSITORY");

export interface SharedFolderRepositoryPort extends RepositoryPort<SharedFolderAggregate> {}
