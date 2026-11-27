import { definePlugin } from "../../kit/plugin.js";
import { businessModuleHasAGlossary } from "./business-module-has-a-glossary.js";
import { folderFileHasAKnownSuffix } from "./folder-file-has-a-known-suffix.js";
import { folderSpecHasATestedSuffix } from "./folder-spec-has-a-tested-suffix.js";
import { moduleClassIsCorePrefixed } from "./module-class-is-core-prefixed.js";
import { moduleHasACategory } from "./module-has-a-category.js";
import { moduleRootFileIsModulePrefixed } from "./module-root-file-is-module-prefixed.js";
import { moduleRootHoldsKnownFolders } from "./module-root-holds-known-folders.js";
import { runnerFolderStaysOutsideNest } from "./runner-folder-stays-outside-nest.js";
import { technicalModuleIsNamedForItsPort } from "./technical-module-is-named-for-its-port.js";

export default definePlugin("verdikt-layout", [
  moduleRootHoldsKnownFolders,
  moduleRootFileIsModulePrefixed,
  moduleClassIsCorePrefixed,
  moduleHasACategory,
  technicalModuleIsNamedForItsPort,
  businessModuleHasAGlossary,
  folderFileHasAKnownSuffix,
  folderSpecHasATestedSuffix,
  runnerFolderStaysOutsideNest,
]);
