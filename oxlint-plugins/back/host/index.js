import { definePlugin } from "../../kit/plugin.js";
import { applicationContextNeverAborts } from "./application-context-never-aborts.js";
import { importsStayInBounds } from "./imports-stay-in-bounds.js";
import { onlyMainHandlesProcessSignals } from "./only-main-handles-process-signals.js";
import { onlyParentChannelReachesTheParent } from "./only-parent-channel-reaches-the-parent.js";
import { routerHandlerMapsResponse } from "./router-handler-maps-response.js";
import { routerHandlerOnlyDelegates } from "./router-handler-only-delegates.js";
import { rpcMapperReturnsLiteral } from "./rpc-mapper-returns-literal.js";
import { srcHoldsOnlyKnownFiles } from "./src-holds-only-known-files.js";

export default definePlugin("verdikt-host", [
  srcHoldsOnlyKnownFiles,
  routerHandlerOnlyDelegates,
  routerHandlerMapsResponse,
  rpcMapperReturnsLiteral,
  importsStayInBounds,
  onlyParentChannelReachesTheParent,
  onlyMainHandlesProcessSignals,
  applicationContextNeverAborts,
]);
