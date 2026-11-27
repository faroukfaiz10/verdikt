import { definePlugin } from "../../kit/plugin.js";
import { apiFolderHoldsOnlyQueriesAndMutations as dataFolderContents } from "./api-folder-holds-only-queries-and-mutations.js";
import { containerMountedByOneRoute as singleMountingRoute } from "./container-mounted-by-one-route.js";
import { featureFolderNamesARole as featureRoleFolders } from "./feature-folder-names-a-role.js";
import { featureRootHoldsOnlyContainers as featureEntryPoints } from "./feature-root-holds-only-containers.js";
import { noSpecInRoutes as routeSpecs } from "./no-spec-in-routes.js";
import { noSupportFiles as strayTestSupport } from "./no-support-files.js";
import { routesEnterFeaturesThroughTheirContainer as routeImports } from "./routes-enter-features-through-their-container.js";

export default definePlugin("verdikt-front-layout", [
  featureEntryPoints,
  featureRoleFolders,
  singleMountingRoute,
  routeImports,
  dataFolderContents,
  strayTestSupport,
  routeSpecs,
]);
