export function findNamedProperty(objectNode, name) {
  return objectNode.properties.find(
    (property) =>
      property.type === "Property" && readStaticKey(property) === name,
  );
}

export function isProviderFactory(fn) {
  const owner = fn.parent;
  if (owner?.type !== "Property" || owner.value !== fn) return false;
  return readStaticKey(owner) === "useFactory";
}

function readStaticKey(property) {
  if (property.computed) return undefined;
  const { key } = property;
  switch (key.type) {
    case "Identifier":
      return key.name;
    case "Literal":
      return typeof key.value === "string" ? key.value : undefined;
    default:
      return undefined;
  }
}
