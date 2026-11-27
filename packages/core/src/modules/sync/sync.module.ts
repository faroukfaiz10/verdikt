import { type DynamicModule, Global, Module } from "@nestjs/common";
import { CoreCommentModule } from "@repo/core/modules/comment/comment.module";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { CoreDocumentModule } from "@repo/core/modules/document/document.module";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { FakeSyncAdapter } from "@repo/core/modules/sync/adapters/sync/fake-sync.adapter";
import { SessionSelectedSyncAdapter } from "@repo/core/modules/sync/adapters/sync/session-selected-sync.adapter";
import {
  SYNC_PORT,
  type SyncPort,
} from "@repo/core/modules/sync/adapters/sync/sync.port";
import { DisconnectCommandHandler } from "@repo/core/modules/sync/commands/disconnect/disconnect.command-handler";
import { WakeSyncCommandHandler } from "@repo/core/modules/sync/commands/wake-sync/wake-sync.command-handler";
import { SyncOrganisationRepository } from "@repo/core/modules/sync/database/sync-organisation/sync-organisation.repository";
import { SYNC_ORGANISATION_REPOSITORY } from "@repo/core/modules/sync/database/sync-organisation/sync-organisation.repository.port";
import { SYNC_DB } from "@repo/core/modules/sync/database/sync.tables";
import { SyncPushPageDomainService } from "@repo/core/modules/sync/domain/services/sync-push-page/sync-push-page.domain-service";
import { SyncStatusDomainService } from "@repo/core/modules/sync/domain/services/sync-status/sync-status.domain-service";
import { GetSyncAnnouncementQueryHandler } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.query-handler";
import { GetSyncModeQueryHandler } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.query-handler";
import { GetSyncStatusQueryHandler } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.query-handler";
import { SyncAnnouncementService } from "@repo/core/modules/sync/services/sync-announcement/sync-announcement.service";
import { SyncDocumentCarryService } from "@repo/core/modules/sync/services/sync-document-carry/sync-document-carry.service";
import { SyncEngineService } from "@repo/core/modules/sync/services/sync-engine/sync-engine.service";
import { SyncOutboxesService } from "@repo/core/modules/sync/services/sync-outboxes/sync-outboxes.service";
import { SyncPokeService } from "@repo/core/modules/sync/services/sync-poke/sync-poke.service";
import { SyncProgressService } from "@repo/core/modules/sync/services/sync-progress/sync-progress.service";
import { SyncPullService } from "@repo/core/modules/sync/services/sync-pull/sync-pull.service";
import { SyncRestoreService } from "@repo/core/modules/sync/services/sync-restore/sync-restore.service";
import { SyncSessionService } from "@repo/core/modules/sync/services/sync-session/sync-session.service";
import { SyncStatusService } from "@repo/core/modules/sync/services/sync-status/sync-status.service";
import { SyncService } from "@repo/core/modules/sync/sync.service";
import { CoreTaskModule } from "@repo/core/modules/task/task.module";
import { CoreTeamModule } from "@repo/core/modules/team/team.module";
import { CoreWorktreeModule } from "@repo/core/modules/worktree/worktree.module";

export interface SyncModuleOptions {
  scriptFile: string | null;
}

interface SyncAdapterInput {
  config: CoreConfigService;
  session: SyncSessionService;
  scriptFile: string | null;
}

function createSyncAdapter({
  config,
  session,
  scriptFile,
}: SyncAdapterInput): SyncPort {
  return config.getAdapterMode() === "fake" || scriptFile !== null
    ? new FakeSyncAdapter(session, scriptFile)
    : new SessionSelectedSyncAdapter(session);
}

@Global()
@Module({})
export class CoreSyncModule {
  public static forRoot({ scriptFile }: SyncModuleOptions): DynamicModule {
    return {
      module: CoreSyncModule,
      imports: [
        CoreTaskModule,
        CoreTeamModule,
        CoreDocumentModule,
        CoreCommentModule,
        CorePreferenceModule,
        CoreWorktreeModule,
      ],
      providers: [
        CoreDatabaseModule.provideTables(SYNC_DB),
        {
          provide: SYNC_ORGANISATION_REPOSITORY,
          useClass: SyncOrganisationRepository,
        },
        {
          provide: SYNC_PORT,
          useFactory: (
            config: CoreConfigService,
            session: SyncSessionService,
          ): SyncPort => createSyncAdapter({ config, session, scriptFile }),
          inject: [CoreConfigService, SyncSessionService],
        },
        SyncSessionService,
        SyncEngineService,
        SyncOutboxesService,
        SyncDocumentCarryService,
        SyncPokeService,
        SyncPullService,
        SyncRestoreService,
        SyncStatusDomainService,
        SyncPushPageDomainService,
        SyncProgressService,
        SyncStatusService,
        SyncService,
        GetSyncModeQueryHandler,
        GetSyncStatusQueryHandler,
        SyncAnnouncementService,
        GetSyncAnnouncementQueryHandler,
        DisconnectCommandHandler,
        WakeSyncCommandHandler,
      ],
      exports: [SyncService],
    };
  }
}
