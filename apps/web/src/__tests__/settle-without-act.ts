const TURNS = 20;

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

export async function settleWithoutAct(): Promise<void> {
  const previous = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    for (let turn = 0; turn < TURNS; turn += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous;
  }
}
