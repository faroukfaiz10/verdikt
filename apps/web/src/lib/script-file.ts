export function scriptFileName(script: { file: string }): string {
  return script.file.slice(script.file.lastIndexOf("/") + 1);
}
