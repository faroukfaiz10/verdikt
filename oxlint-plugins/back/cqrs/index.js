import { definePlugin } from "../../kit/plugin.js";
import { busResultIsInferred } from "./bus-result-is-inferred.js";
import { handlerIsAProvider } from "./handler-is-a-provider.js";
import { handlerMatchesItsMessage } from "./handler-matches-its-message.js";
import { messageExtendsTypedBase } from "./message-extends-typed-base.js";
import { messagePropsAreRequired } from "./message-props-are-required.js";

export default definePlugin("verdikt-cqrs", [
  messageExtendsTypedBase,
  messagePropsAreRequired,
  handlerMatchesItsMessage,
  busResultIsInferred,
  handlerIsAProvider,
]);
