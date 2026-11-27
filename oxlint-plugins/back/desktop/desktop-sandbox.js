export function inDesktop(rest) {
  return `/work/verdikt/apps/desktop/src/${rest}`;
}

export function inMain(rest) {
  return inDesktop(`main/${rest}`);
}

export function inPreload(rest) {
  return inDesktop(`preload/${rest}`);
}

export const electronImport = (...names) =>
  `import { ${names.join(", ")} } from "electron";\n`;
