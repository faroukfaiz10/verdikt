import {
  exportedConstInits,
  isSdkIndexFile,
  locateContractFile,
  readPropertyKey,
  reservedContractKeys,
  walkContractTree,
} from "./sdk-file.js";

export const noReservedContractKey = {
  id: "no-reserved-contract-key",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid then, bind, call, apply, valueOf, toString and toJSON as keys of an oRPC contract object.",
    },
    schema: [],
    messages: {
      reservedKey:
        "`{{key}}` is a key the oRPC client proxy keeps for itself (promises, functions and serialisation look it up), so a procedure under it is unreachable and can make the client look like a thenable. Rename the key.",
    },
  },
  create(context) {
    const inContract = locateContractFile(context.filename) !== null;
    if (!inContract && !isSdkIndexFile(context.filename)) return {};
    return {
      Program(program) {
        for (const { name, init } of exportedConstInits(program)) {
          if (!inContract && name !== "hostContract") continue;
          walkContractTree(init, {
            onObject(object) {
              reportReservedKeys(context, object);
            },
          });
        }
      },
    };
  },
};

function reportReservedKeys(context, object) {
  for (const property of object.properties) {
    if (property.type !== "Property") continue;
    const key = readPropertyKey(property);
    if (key === null || !reservedContractKeys.has(key)) continue;
    context.report({
      node: property.key,
      messageId: "reservedKey",
      data: { key },
    });
  }
}
