import { MESSAGES, type MessageCode } from "~/lib/messages";

export function messageText(
  code: MessageCode,
  values: Readonly<Record<string, string>> = {},
): string {
  let text: string = MESSAGES[code].text;
  for (const [name, value] of Object.entries(values)) {
    text = text.replace(`{${name}}`, value);
  }
  return text;
}
