export type PromptState = { buffer: string; pasting: string | null };

export type PromptStep = {
  state: PromptState;
  output: string;
  pasted: string[];
  submitted: string[];
};

export const EMPTY_PROMPT: PromptState = { buffer: "", pasting: null };

const PASTE_START = "\u001B[200~";
const PASTE_END = "\u001B[201~";
const ERASE = "\u007F";
const ERASED = "\b \b";

function framed(step: PromptStep, text: string): string {
  const pasting = `${step.state.pasting ?? ""}${text}`;
  const end = pasting.indexOf(PASTE_END);
  if (end === -1) {
    step.state = { ...step.state, pasting };
    return "";
  }
  const frame = pasting.slice(0, end);
  step.pasted.push(frame);
  step.output += `pasted:${String(frame.length)}\r\n`;
  step.state = { buffer: `${step.state.buffer}${frame}`, pasting: null };
  return pasting.slice(end + PASTE_END.length);
}

function typedKey(step: PromptStep, key: string): void {
  const { buffer } = step.state;
  if (key === "\r" || key === "\n") {
    step.submitted.push(buffer);
    step.output += "\r\n";
    step.state = { ...step.state, buffer: "" };
  } else if (key === ERASE) {
    step.output += buffer === "" ? "" : ERASED;
    step.state = { ...step.state, buffer: buffer.slice(0, -1) };
  } else {
    step.output += key;
    step.state = { ...step.state, buffer: `${buffer}${key}` };
  }
}

function typed(step: PromptStep, text: string): string {
  const start = text.indexOf(PASTE_START);
  const keys = start === -1 ? text : text.slice(0, start);
  let previous = "";
  for (const key of keys) {
    if (key !== "\n" || previous !== "\r") {
      typedKey(step, key);
    }
    previous = key;
  }
  if (start === -1) {
    return "";
  }
  step.state = { ...step.state, pasting: "" };
  return text.slice(start + PASTE_START.length);
}

export function promptStep(state: PromptState, chunk: string): PromptStep {
  const step: PromptStep = { state, output: "", pasted: [], submitted: [] };
  let rest = chunk;
  while (rest !== "") {
    rest = step.state.pasting === null ? typed(step, rest) : framed(step, rest);
  }
  return step;
}
