import { ScriptRunAggregate } from "@repo/core/modules/script/domain/script-run/script-run.aggregate";
import { ScriptRunMapper } from "@repo/core/modules/script/mappers/script-run.mapper";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-15T10:00:00.000Z");

describe("ScriptRunMapper", () => {
  const mapper = new ScriptRunMapper();

  function row() {
    return {
      ...mapper.toPersistence(
        ScriptRunAggregate.open({ taskId: "task", script: "launch", at: AT }),
      ),
      failure: null,
      exit_code: null,
      signal: null,
      fingerprint: null,
      started_at: null,
      ended_at: null,
      path_seen: null,
      log: null,
      created_at: AT,
      updated_at: AT,
    };
  }

  it("gives back a run as it was kept, its log through its versioned JSON", () => {
    const run = ScriptRunAggregate.open({
      taskId: "task",
      script: "launch",
      at: AT,
    });
    run.start({ fingerprint: "abc", at: AT });
    run.pass({
      log: { lines: [{ n: 0, stream: "out", text: "ok" }], dropped: 0 },
      at: AT,
    });

    const kept = mapper.toPersistence(run);

    expect(kept.log).toBe(
      '{"v":1,"value":{"lines":[{"n":0,"stream":"out","text":"ok"}],"dropped":0}}',
    );
    expect(
      mapper.toDomain({ ...row(), ...kept, status: "passed", exit_code: 0 })
        .log,
    ).toEqual(run.log);
  });

  it("refuses a script it does not know, and reads a failure it does not know as none", () => {
    expect(() => mapper.toDomain({ ...row(), script: "deploy" })).toThrow(
      "no script is called deploy",
    );
    expect(
      mapper.toDomain({ ...row(), status: "failed", failure: "melted" })
        .failure,
    ).toBeNull();
  });
});
