import { Module } from "@nestjs/common";

import { GetDocumentPageController } from "~/link-page/queries/get-document-page/get-document-page.controller";
import { GetDocumentPageQueryHandler } from "~/link-page/queries/get-document-page/get-document-page.query-handler";
import { GetInvitePageController } from "~/link-page/queries/get-link-page/get-invite-page.controller";
import { GetLinkPageQueryHandler } from "~/link-page/queries/get-link-page/get-link-page.query-handler";
import { GetResetPageController } from "~/link-page/queries/get-link-page/get-reset-page.controller";

@Module({
  controllers: [
    GetInvitePageController,
    GetResetPageController,
    GetDocumentPageController,
  ],
  providers: [GetLinkPageQueryHandler, GetDocumentPageQueryHandler],
})
export class LinkPageModule {}
