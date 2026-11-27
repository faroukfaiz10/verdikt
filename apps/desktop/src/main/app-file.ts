import { join, normalize, relative, sep } from "node:path";

function decode(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return null;
  }
}

export function resolveAppFile(root: string, pathname: string): string | null {
  const decoded = decode(pathname);
  if (decoded === null || decoded.includes("\0")) {
    return null;
  }
  const base = root.endsWith(sep) ? root : `${root}${sep}`;
  const target = normalize(join(base, decoded));
  if (target !== root && !target.startsWith(base)) {
    return null;
  }
  return target;
}

export function appPathOf(root: string, file: string): string {
  return `/${relative(root, file).split(sep).join("/")}`;
}
