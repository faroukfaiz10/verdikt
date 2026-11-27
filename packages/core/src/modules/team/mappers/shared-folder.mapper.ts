import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import type { SharedFolderTable } from "@repo/db/sqlite/tables/shared-folder.table";
import type { Insertable, Selectable } from "kysely";

export class SharedFolderMapper implements PersistenceMapper<
  SharedFolderAggregate,
  SharedFolderTable
> {
  public toDomain(row: Selectable<SharedFolderTable>): SharedFolderAggregate {
    return new SharedFolderAggregate({
      id: row.task_id,
      props: {
        memberTaskId: row.member_task_id,
        memberId: row.member_id,
        memberName: row.member_name,
        memberTaskTitle: row.member_task_title,
        orgId: row.org_id,
      },
      createdAt: row.created_at,
      updatedAt: row.created_at,
    });
  }

  public toPersistence(
    folder: SharedFolderAggregate,
  ): Insertable<SharedFolderTable> {
    return {
      task_id: folder.taskId,
      member_task_id: folder.memberTaskId,
      member_id: folder.memberId,
      member_name: folder.memberName,
      member_task_title: folder.memberTaskTitle,
      org_id: folder.orgId,
      created_at: folder.createdAt,
    };
  }
}
