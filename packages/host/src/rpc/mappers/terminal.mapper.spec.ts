import {
  toOpenTerminalCommand,
  toTerminalDone,
} from "@repo/host/rpc/mappers/terminal.mapper";
import type { OpenTerminalInput } from "@repo/sdk";
import { expect, it } from "vitest";

it("copies into the command only the fields core declares", () => {
  const input: OpenTerminalInput = {
    terminalId: "0190a3c2-7b1e-7c00-8000-000000000001",
    program: "shell",
    cwd: null,
    taskId: "0190a3c2-7b1e-7c00-8000-000000000002",
    sessionId: "0190a3c2-7b1e-7c00-8000-000000000003",
    cols: 80,
    rows: 24,
  };
  Reflect.set(input, "smuggled", true);

  expect(toOpenTerminalCommand(input).props).toStrictEqual({
    terminalId: "0190a3c2-7b1e-7c00-8000-000000000001",
    program: "shell",
    cwd: null,
    taskId: "0190a3c2-7b1e-7c00-8000-000000000002",
    sessionId: "0190a3c2-7b1e-7c00-8000-000000000003",
    cols: 80,
    rows: 24,
  });
});

it("answers a command that returns nothing with the contract's null", () => {
  expect(toTerminalDone()).toBeNull();
});
