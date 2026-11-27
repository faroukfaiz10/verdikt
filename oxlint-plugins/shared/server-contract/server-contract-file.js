import { locateInPackageSource, toPosix } from "../../kit/paths.js";
import { exportedConstInits, readChain } from "../sdk/sdk-file.js";

const contractFileName = /^[a-z0-9]+(?:-[a-z0-9]+)*\.contract\.ts$/;
const specFileName = /\.spec\.[cm]?[jt]s$/;

export function locateInServerContractSource(filename) {
  if (typeof filename !== "string" || toPosix(filename) !== filename)
    return null;
  const place = locateInPackageSource(filename, "packages/server-contract");
  if (place === null || specFileName.test(place.fileName)) return null;
  return place;
}

export function isServerContractFile(filename) {
  const place = locateInServerContractSource(filename);
  return place?.folders.length === 0 && contractFileName.test(place.fileName);
}

function isProcedureRoot(name) {
  return name === "oc" || (name !== null && name.endsWith("Procedure"));
}

export function walkProcedures(node, onProcedure) {
  if (node === null || node === undefined) return;
  if (node.type === "ObjectExpression") {
    for (const property of node.properties) {
      if (property.type === "Property")
        walkProcedures(property.value, onProcedure);
    }
    return;
  }
  const chain = readChain(node);
  if (!isProcedureRoot(chain.root)) return;
  onProcedure(node, chain);
}

export function exportedProcedureTrees(program) {
  return exportedConstInits(program).map(({ init }) => init);
}
