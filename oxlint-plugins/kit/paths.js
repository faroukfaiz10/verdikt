import { isAbsolute, join, resolve } from "node:path";

export function toPosix(path) {
  return path.replaceAll("\\", "/");
}

export function segments(path) {
  return toPosix(path)
    .split("/")
    .filter((part) => part !== "");
}

export function afterLastSrc(path) {
  const parts = segments(path);
  const folders = parts.slice(0, -1);
  const srcIndex = folders.lastIndexOf("src");
  if (srcIndex === -1) return null;
  return parts.slice(srcIndex + 1).join("/");
}

export function hasFolder(path, name) {
  const folders = segments(path).slice(0, -1);
  const wanted = segments(name);
  if (wanted.length === 0) return false;
  for (let start = 0; start + wanted.length <= folders.length; start += 1) {
    if (wanted.every((part, offset) => folders[start + offset] === part))
      return true;
  }
  return false;
}

export function fileStem(path) {
  const fileName = segments(path).at(-1) ?? "";
  const lastDot = fileName.lastIndexOf(".");
  return lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
}

export function locateInPackageSource(filename, packagePath) {
  if (typeof filename !== "string") return null;
  const parts = segments(filename);
  const srcDepth = findSourceDepth(parts, [...segments(packagePath), "src"]);
  if (srcDepth === -1) return null;
  const inner = parts.slice(srcDepth + 1);
  const directoryParts = parts.slice(0, srcDepth + 1);
  return {
    sourceDirectory: isAbsolute(filename)
      ? join("/", ...directoryParts)
      : resolve(process.cwd(), ...directoryParts),
    folders: inner.slice(0, -1),
    fileName: inner.at(-1),
    path: inner.join("/"),
  };
}

function findSourceDepth(parts, sourcePath) {
  for (let end = parts.length - 2; end >= sourcePath.length - 1; end -= 1) {
    const start = end - sourcePath.length + 1;
    if (sourcePath.every((word, offset) => parts[start + offset] === word))
      return end;
  }
  return -1;
}
