import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { HttpExceptionFilter } from "~/http-logging/http-exception.filter";
import { HttpLoggerMiddleware } from "~/http-logging/http-logger.middleware";

@Module({
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    HttpLoggerMiddleware,
  ],
  exports: [HttpLoggerMiddleware],
})
export class HttpLoggingModule {}
