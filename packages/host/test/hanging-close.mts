import { NestApplicationContext } from "@nestjs/core";

NestApplicationContext.prototype.close = () => new Promise(() => undefined);
