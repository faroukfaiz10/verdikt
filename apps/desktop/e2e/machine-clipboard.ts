import type { ElectronApplication } from "@playwright/test";

type KeptEntry =
  | { mime: string; kind: "bytes"; base64: string }
  | { mime: string; kind: "bookmark"; title: string; url: string };

type KeptClipboard = {
  text: string;
  items: KeptEntry[][];
};

const STANDARD_MIMES = new Set([
  "text/plain",
  "text/html",
  "text/rtf",
  "image/png",
]);

export async function keepMachineClipboard(
  app: ElectronApplication,
): Promise<() => Promise<void>> {
  const kept: KeptClipboard = await app.evaluate(async ({ clipboard }) => {
    const items: KeptEntry[][] = [];
    for (const item of await clipboard.read()) {
      const entries: KeptEntry[] = [];
      for (const mime of item.types) {
        const payload = await item.getType(mime).catch((error: unknown) => {
          throw new Error(`cannot keep the clipboard's ${mime}`, {
            cause: error,
          });
        });
        if (payload instanceof Blob) {
          const bytes = Buffer.from(await payload.arrayBuffer());
          entries.push({
            mime,
            kind: "bytes",
            base64: bytes.toString("base64"),
          });
        } else {
          entries.push({
            mime,
            kind: "bookmark",
            title: payload.title,
            url: payload.url,
          });
        }
      }
      if (entries.length > 0) {
        items.push(entries);
      }
    }
    return { text: await clipboard.readText(), items };
  });
  return () => restoreMachineClipboard(app, kept);
}

function standardOnly(items: KeptEntry[][]): KeptEntry[][] {
  return items
    .map((entries) => entries.filter((entry) => STANDARD_MIMES.has(entry.mime)))
    .filter((entries) => entries.length > 0);
}

async function restoreMachineClipboard(
  app: ElectronApplication,
  kept: KeptClipboard,
): Promise<void> {
  await app.evaluate(
    async ({ clipboard, ClipboardItem }, saved) => {
      const toItem = (entries: KeptEntry[]) =>
        new ClipboardItem(
          Object.fromEntries(
            entries.map((entry) => [
              entry.mime,
              entry.kind === "bookmark"
                ? { title: entry.title, url: entry.url }
                : new Blob([Buffer.from(entry.base64, "base64")], {
                    type: entry.mime,
                  }),
            ]),
          ),
        );
      const attempts = [saved.items, saved.standard];
      clipboard.clear();
      for (const items of attempts) {
        if (items.length === 0) {
          continue;
        }
        try {
          await clipboard.write(items.map(toItem));
          break;
        } catch {
          clipboard.clear();
        }
      }
      if ((await clipboard.readText()) !== saved.text) {
        await clipboard.writeText(saved.text);
      }
      if ((await clipboard.readText()) !== saved.text) {
        throw new Error("the clipboard's text could not be put back");
      }
    },
    { ...kept, standard: standardOnly(kept.items) },
  );
}
