export function lookUpBinding(scope, name) {
  if (!scope) return null;
  const own =
    scope.set?.get(name) ??
    scope.variables.find((variable) => variable.name === name);
  return own ?? lookUpBinding(scope.upper, name);
}
