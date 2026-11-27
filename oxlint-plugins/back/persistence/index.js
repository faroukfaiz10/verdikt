import { definePlugin } from "../../kit/plugin.js";
import { databaseServiceStaysInItsModule } from "./database-service-stays-in-its-module.js";
import { handlerWritesOneRepository } from "./handler-writes-one-repository.js";
import { mapperImplementsMapperInterface } from "./mapper-implements-mapper-interface.js";
import { mapperResponseDtoMatchesMapper } from "./mapper-response-dto-matches-mapper.js";
import { mapperToDomainReturnsConstruction } from "./mapper-to-domain-returns-construction.js";
import { moduleImportsOnlyItsTables } from "./module-imports-only-its-tables.js";
import { noNonEntityRepositoryReturn } from "./no-non-entity-repository-return.js";
import { noRawJsonInPersistence } from "./no-raw-json-in-persistence.js";
import { portHidesTheDatabase } from "./port-hides-the-database.js";
import { repositoryImplementsPort } from "./repository-implements-port.js";
import { repositoryPortExtendsBase } from "./repository-port-extends-base.js";
import { transactionCallsOnlyTheTransaction } from "./transaction-calls-only-the-transaction.js";
import { transactionOnlyInRepository } from "./transaction-only-in-repository.js";

export default definePlugin("verdikt-persistence", [
  repositoryImplementsPort,
  repositoryPortExtendsBase,
  mapperImplementsMapperInterface,
  mapperResponseDtoMatchesMapper,
  mapperToDomainReturnsConstruction,
  noNonEntityRepositoryReturn,
  noRawJsonInPersistence,
  transactionOnlyInRepository,
  transactionCallsOnlyTheTransaction,
  portHidesTheDatabase,
  handlerWritesOneRepository,
  databaseServiceStaysInItsModule,
  moduleImportsOnlyItsTables,
]);
