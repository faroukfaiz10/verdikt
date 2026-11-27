import { Module } from "@nestjs/common";

import { GetCompatibilityQueryHandler } from "~/compatibility/queries/get-compatibility/get-compatibility.query-handler";

@Module({
  providers: [GetCompatibilityQueryHandler],
})
export class CompatibilityModule {}
