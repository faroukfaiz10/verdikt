import { definePlugin } from "../../kit/plugin.js";
import { noConditionalVariant } from "./no-conditional-variant.js";
import { noHandMadeSurface } from "./no-hand-made-surface.js";
import { noInertMotionReduce } from "./no-inert-motion-reduce.js";
import { noRawColor } from "./no-raw-color.js";
import { noRawTextStyle } from "./no-raw-text-style.js";

export default definePlugin("verdikt-design-system", [
  noConditionalVariant,
  noHandMadeSurface,
  noInertMotionReduce,
  noRawColor,
  noRawTextStyle,
]);
