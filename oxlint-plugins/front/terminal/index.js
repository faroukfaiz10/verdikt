import { definePlugin } from "../../kit/plugin.js";
import { xtermEscapeHatchesStayInTheFactory } from "./xterm-escape-hatches-stay-in-the-factory.js";

export default definePlugin("verdikt-terminal", [
  xtermEscapeHatchesStayInTheFactory,
]);
