import { builtinRules } from "eslint/use-at-your-own-risk";

export default {
  meta: { name: "eslint-core" },
  rules: {
    "require-atomic-updates": builtinRules.get("require-atomic-updates"),
  },
};
