import { definePlugin } from "../../kit/plugin.js";
import { moduleExportsServiceOnly } from "./module-exports-service-only.js";
import { noModuleRefInFactory } from "./no-module-ref-in-factory.js";
import { noMoreThanTwoPositionalParams } from "./no-more-than-two-positional-params.js";
import { noTypeOnlyDiParam } from "./no-type-only-di-param.js";
import { requestDtoStaysAtTheHttpEdge } from "./request-dto-stays-at-the-http-edge.js";

export default definePlugin("verdikt-nest", [
  noMoreThanTwoPositionalParams,
  moduleExportsServiceOnly,
  noModuleRefInFactory,
  noTypeOnlyDiParam,
  requestDtoStaysAtTheHttpEdge,
]);
