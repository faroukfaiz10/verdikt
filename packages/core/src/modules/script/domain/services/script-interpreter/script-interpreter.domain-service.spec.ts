import { ScriptInterpreterDomainService } from "@repo/core/modules/script/domain/services/script-interpreter/script-interpreter.domain-service";
import { describe, expect, it } from "vitest";

const PATH = ".verdikt/launch.sh";

describe("ScriptInterpreterDomainService", () => {
  const interpreters = new ScriptInterpreterDomainService();

  it("keeps each script in the .verdikt folder of the worktree", () => {
    expect(interpreters.pathOf("launch")).toBe(".verdikt/launch.sh");
    expect(interpreters.pathOf("teardown")).toBe(".verdikt/teardown.sh");
  });

  it("runs the script through the interpreter its shebang names, env included", () => {
    expect(
      interpreters.interpreterOf({
        content: "#!/usr/bin/env bash\necho\n",
        path: PATH,
      }),
    ).toEqual({ command: "/usr/bin/env", args: ["bash", PATH] });
  });

  it("passes the arguments of the shebang before the script", () => {
    expect(
      interpreters.interpreterOf({ content: "#! /bin/bash -eu\n", path: PATH }),
    ).toEqual({ command: "/bin/bash", args: ["-eu", PATH] });
  });

  it("reads a shebang ended by CRLF", () => {
    expect(
      interpreters.interpreterOf({
        content: "#!/bin/zsh\r\necho\r\n",
        path: PATH,
      }),
    ).toEqual({ command: "/bin/zsh", args: [PATH] });
  });

  it("runs a script without a shebang, or with an empty one, through /bin/sh", () => {
    expect(
      interpreters.interpreterOf({ content: "echo hi\n", path: PATH }),
    ).toEqual({
      command: "/bin/sh",
      args: [PATH],
    });
    expect(interpreters.interpreterOf({ content: "#!\n", path: PATH })).toEqual(
      {
        command: "/bin/sh",
        args: [PATH],
      },
    );
    expect(interpreters.interpreterOf({ content: "", path: PATH })).toEqual({
      command: "/bin/sh",
      args: [PATH],
    });
  });
});
