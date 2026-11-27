import { Module } from "@nestjs/common";
import {
  ACCOUNT_NAME_PORT,
  type AccountNamePort,
} from "@repo/core/modules/comment/adapters/account-name/account-name.port";
import { CliAccountNameAdapter } from "@repo/core/modules/comment/adapters/account-name/cli-account-name.adapter";
import { FakeAccountNameAdapter } from "@repo/core/modules/comment/adapters/account-name/fake-account-name.adapter";
import { CreateCommentThreadCommandHandler } from "@repo/core/modules/comment/commands/create-comment-thread/create-comment-thread.command-handler";
import { DeleteCommentCommandHandler } from "@repo/core/modules/comment/commands/delete-comment/delete-comment.command-handler";
import { EditCommentCommandHandler } from "@repo/core/modules/comment/commands/edit-comment/edit-comment.command-handler";
import { ReopenCommentThreadCommandHandler } from "@repo/core/modules/comment/commands/reopen-comment-thread/reopen-comment-thread.command-handler";
import { ReplyToCommentThreadCommandHandler } from "@repo/core/modules/comment/commands/reply-to-comment-thread/reply-to-comment-thread.command-handler";
import { ResolveCommentThreadCommandHandler } from "@repo/core/modules/comment/commands/resolve-comment-thread/resolve-comment-thread.command-handler";
import { CommentService } from "@repo/core/modules/comment/comment.service";
import { CommentThreadRepository } from "@repo/core/modules/comment/database/comment-thread/comment-thread.repository";
import { COMMENT_THREAD_REPOSITORY } from "@repo/core/modules/comment/database/comment-thread/comment-thread.repository.port";
import { COMMENT_DB } from "@repo/core/modules/comment/database/comment.tables";
import { CountOpenCommentThreadsQueryHandler } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.query-handler";
import { GetCommentAuthorQueryHandler } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.query-handler";
import { ListCommentThreadsQueryHandler } from "@repo/core/modules/comment/queries/list-comment-threads/list-comment-threads.query-handler";
import { CommentAuthorService } from "@repo/core/modules/comment/services/comment-author/comment-author.service";
import { CommentCountService } from "@repo/core/modules/comment/services/comment-count/comment-count.service";
import { CommentOutboxTargetService } from "@repo/core/modules/comment/services/comment-outbox-target/comment-outbox-target.service";
import { CommentOutboxService } from "@repo/core/modules/comment/services/comment-outbox/comment-outbox.service";
import { CommentResolutionOutboxService } from "@repo/core/modules/comment/services/comment-resolution-outbox/comment-resolution-outbox.service";
import { CommentThreadOutboxService } from "@repo/core/modules/comment/services/comment-thread-outbox/comment-thread-outbox.service";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { ProcessService } from "@repo/core/modules/process/process.service";

@Module({
  imports: [CorePreferenceModule],
  providers: [
    CoreDatabaseModule.provideTables(COMMENT_DB),
    { provide: COMMENT_THREAD_REPOSITORY, useClass: CommentThreadRepository },
    {
      provide: ACCOUNT_NAME_PORT,
      useFactory: (
        config: CoreConfigService,
        processes: ProcessService,
        logging: LoggingService,
      ): AccountNamePort =>
        config.getAdapterMode() === "fake"
          ? new FakeAccountNameAdapter()
          : new CliAccountNameAdapter({
              processes,
              logger: logging.child({ context: "comment" }),
            }),
      inject: [CoreConfigService, ProcessService, LoggingService],
    },
    CommentAuthorService,
    CommentOutboxTargetService,
    CommentThreadOutboxService,
    CommentOutboxService,
    CommentResolutionOutboxService,
    CommentCountService,
    ListCommentThreadsQueryHandler,
    GetCommentAuthorQueryHandler,
    CreateCommentThreadCommandHandler,
    ReplyToCommentThreadCommandHandler,
    EditCommentCommandHandler,
    DeleteCommentCommandHandler,
    ResolveCommentThreadCommandHandler,
    ReopenCommentThreadCommandHandler,
    CountOpenCommentThreadsQueryHandler,
    CommentService,
  ],
  exports: [CommentService],
})
export class CoreCommentModule {}
