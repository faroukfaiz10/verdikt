import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import type { SharedFolderRepositoryPort } from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import {
  TEAM_DB,
  type TeamDb,
} from "@repo/core/modules/team/database/team.tables";
import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { SharedFolderMapper } from "@repo/core/modules/team/mappers/shared-folder.mapper";

@Injectable()
export class SharedFolderRepository implements SharedFolderRepositoryPort {
  readonly #mapper = new SharedFolderMapper();

  public constructor(@Inject(TEAM_DB) private readonly db: TeamDb) {}

  public async findAll(): Promise<SharedFolderAggregate[]> {
    const rows = await this.db
      .selectFrom("shared_folder")
      .selectAll()
      .orderBy("created_at")
      .orderBy("task_id")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(id: AggregateID): Promise<SharedFolderAggregate | null> {
    const row = await this.db
      .selectFrom("shared_folder")
      .selectAll()
      .where("task_id", "=", id)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(
    folders: SharedFolderAggregate | readonly SharedFolderAggregate[],
  ): Promise<void> {
    const rows = (
      folders instanceof SharedFolderAggregate ? [folders] : folders
    ).map((folder) => this.#mapper.toPersistence(folder));
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("shared_folder")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("task_id").doUpdateSet((update) => ({
            member_task_id: update.ref("excluded.member_task_id"),
            member_id: update.ref("excluded.member_id"),
            member_name: update.ref("excluded.member_name"),
            member_task_title: update.ref("excluded.member_task_title"),
            org_id: update.ref("excluded.org_id"),
          })),
        )
        .execute();
    });
  }

  public async delete(folder: SharedFolderAggregate): Promise<boolean> {
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .deleteFrom("shared_folder")
          .where("task_id", "=", folder.id)
          .executeTakeFirst(),
      );
    return result.numDeletedRows > 0n;
  }
}
