import type { FileKind } from "@repo/sdk";

import type { PathTarget } from "~/features/reader/lib/reader-document";

const UNKNOWN_EDITOR = "your editor";

const BINARY =
  /\.(?:7z|a|avi|bin|bmp|bz2|class|db|dll|dmg|dylib|eot|exe|flac|gif|gz|heic|icns|ico|iso|jar|jpeg|jpg|m4a|mkv|mov|mp3|mp4|node|o|ogg|otf|pdf|png|psd|pyc|rar|so|sqlite|tar|tgz|tif|tiff|ttf|wasm|wav|webm|webp|woff|woff2|xz|zip)$/i;

export function opensWhere(path: string): PathTarget {
  return BINARY.test(path) ? "editor" : "tab";
}

export function targetOfKind(kind: FileKind | null): PathTarget | null {
  switch (kind) {
    case null: {
      return null;
    }
    case "other": {
      return "editor";
    }
    case "markdown":
    case "html":
    case "text": {
      return "tab";
    }
  }
}

export function editorLabel(name: string | undefined): string {
  return name ?? UNKNOWN_EDITOR;
}
