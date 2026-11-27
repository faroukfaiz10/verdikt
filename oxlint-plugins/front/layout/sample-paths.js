export function inWebApp(rest) {
  return `/work/verdikt/apps/web/src/${rest}`;
}

export function inCompanionApp(rest) {
  return `/work/verdikt/apps/companion/panel/src/${rest}`;
}

export function onWindows(rest) {
  return `C:\\work\\verdikt\\apps\\web\\src\\${rest.replaceAll("/", "\\")}`;
}
