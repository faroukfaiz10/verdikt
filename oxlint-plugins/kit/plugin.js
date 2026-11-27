export function definePlugin(name, rules) {
  const rulesById = {};
  for (const rule of rules) {
    if (typeof rule?.id !== "string" || rule.id === "") {
      throw new TypeError(
        `Plugin ${name} received a rule without a string id.`,
      );
    }
    if (Object.hasOwn(rulesById, rule.id)) {
      throw new Error(`Plugin ${name} received the rule id ${rule.id} twice.`);
    }
    rulesById[rule.id] = rule;
  }
  return { meta: { name }, rules: rulesById };
}

export function reportOnWholeFile(context, message) {
  if (message === null) return {};
  return {
    Program(program) {
      context.report({ node: program, message });
    },
  };
}
