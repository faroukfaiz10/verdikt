import { definePlugin } from "../../kit/plugin.js";
import { buildingBlockIsAGlossaryTerm } from "./building-block-is-a-glossary-term.js";
import { buildingBlockNaming } from "./building-block-naming.js";
import { domainNeverReadsTheClock } from "./domain-never-reads-the-clock.js";
import { entityLivesUnderItsAggregate } from "./entity-lives-under-its-aggregate.js";
import { noAggregateInProps } from "./no-aggregate-in-props.js";
import { noEntityInValueObject } from "./no-entity-in-value-object.js";
import { repositoryPersistsAnAggregate } from "./repository-persists-an-aggregate.js";
import { sharedValueObjectLivesInLibs } from "./shared-value-object-lives-in-libs.js";

export default definePlugin("verdikt-ddd", [
  buildingBlockIsAGlossaryTerm,
  buildingBlockNaming,
  domainNeverReadsTheClock,
  entityLivesUnderItsAggregate,
  noAggregateInProps,
  noEntityInValueObject,
  repositoryPersistsAnAggregate,
  sharedValueObjectLivesInLibs,
]);
