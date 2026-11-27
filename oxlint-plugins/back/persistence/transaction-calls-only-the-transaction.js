import {
  calledName,
  chainCalls,
  chainRoot,
  isFunction,
  locateInCore,
} from "./core-source.js";

const EXECUTE_METHODS = new Set([
  "execute",
  "executeTakeFirst",
  "executeTakeFirstOrThrow",
]);

export const transactionCallsOnlyTheTransaction = {
  id: "transaction-calls-only-the-transaction",
  meta: {
    type: "problem",
    docs: {
      description:
        "Inside a transaction callback, await and return only queries built on the transaction itself, never the outer connection or anything else.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCore(context.filename);
    if (place === null || place.isSpec) return {};
    return {
      CallExpression(node) {
        if (calledName(node) === "startTransaction") {
          context.report({
            node,
            message:
              "`startTransaction()` returns a transaction the code commits or rolls back by hand, so nothing can check what runs while it is open or that it always ends. Use `transaction().execute(async (trx) => { ... })`, which commits when the callback returns and rolls back when it throws.",
          });
          return;
        }
        const transaction = transactionCallback(node);
        if (transaction === null) return;
        checkCallback(context, transaction);
      },
    };
  },
};

function transactionCallback(node) {
  if (calledName(node) !== "execute") return null;
  const opened = chainCalls(node.callee).find(
    (call) => calledName(call) === "transaction",
  );
  const [callback] = node.arguments;
  if (opened === undefined || !isFunction(callback)) return null;
  const [parameter] = callback.params;
  return {
    callback,
    name: parameter?.type === "Identifier" ? parameter.name : null,
    connection: opened.callee.object,
  };
}

function checkCallback(context, { callback, name, connection }) {
  const outer = context.sourceCode.getText(connection);
  const reported = new Set();
  const report = (node, message) => {
    if (reported.has(node)) return;
    reported.add(node);
    context.report({ node, message });
  };
  for (const node of descendants(callback.body)) {
    if (context.sourceCode.getText(node) === outer && node !== connection) {
      report(node, deadlockMessage(outer));
    } else if (node.type === "AwaitExpression") {
      checkOperand({ operand: node.argument, name, report, context, outer });
    }
  }
  for (const returned of returnedExpressions(callback)) {
    checkOperand({ operand: returned, name, report, context, outer });
  }
}

function checkOperand({ operand, name, report, context, outer }) {
  if (operand === null || operand === undefined) return;
  const target =
    operand.type === "AwaitExpression" ? operand.argument : operand;
  if (isOnTransaction(target, name)) return;
  if (context.sourceCode.getText(target).startsWith(outer)) return;
  report(
    target,
    `This transaction awaits something other than a query on \`${name ?? "its transaction"}\`. On the host, SQLite runs one query at a time on one connection, so while the transaction is open every other query of the app waits for it: awaiting a file, a process, the network or another service here freezes the host, and a query on the outer connection waits for a transaction that waits for it, forever. Do that work before the transaction opens and pass its result in, then build every awaited query on \`${name ?? "the transaction"}\`. To share a query between repository methods, write the shared part as a fragment that takes a query builder and chain it on the transaction, as in \`${name ?? "trx"}.insertInto(...).$call(upsertStamp).execute()\`, or pass it as the \`onConflict\` callback.`,
  );
}

function isOnTransaction(node, name) {
  if (name === null) return false;
  const root = chainRoot(node);
  if (root?.type === "Identifier" && root.name === name) return true;
  return chainCalls(node).some(
    (call) =>
      EXECUTE_METHODS.has(calledName(call)) &&
      call.arguments.length === 1 &&
      call.arguments[0].type === "Identifier" &&
      call.arguments[0].name === name,
  );
}

function deadlockMessage(outer) {
  return `\`${outer}\` is the connection this transaction was opened on. A query on it inside the transaction runs outside the transaction, and on SQLite, which has one connection, it waits for the transaction to end while the transaction waits for it: the host hangs forever. Use the transaction parameter instead.`;
}

function returnedExpressions(callback) {
  if (callback.body.type !== "BlockStatement") return [callback.body];
  const returned = [];
  for (const node of descendants(callback.body, { intoFunctions: false })) {
    if (node.type === "ReturnStatement" && node.argument !== null) {
      returned.push(node.argument);
    }
  }
  return returned;
}

function* descendants(root, { intoFunctions = true } = {}) {
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    yield node;
    for (const [key, value] of Object.entries(node)) {
      if (key === "parent") continue;
      for (const child of Array.isArray(value) ? value : [value]) {
        if (typeof child?.type !== "string") continue;
        if (!intoFunctions && isFunction(child)) continue;
        stack.push(child);
      }
    }
  }
}
