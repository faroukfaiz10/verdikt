import { suite } from "../../kit/cases.js";
import { sharedValueObjectLivesInLibs as rule } from "./shared-value-object-lives-in-libs.js";

const modules = "/work/verdikt/packages/core/src/modules";
const shared =
  /`email\.vo` is a value object of the `members` module, and `tasks` imports it/;

suite(rule, {
  accepts: [
    {
      title: "the members module uses its own email value object",
      file: `${modules}/members/domain/member/member.aggregate.ts`,
      source: `import { EmailVO } from "@repo/core/modules/members/domain/member/email.vo";`,
    },
    {
      title: "the tasks module uses a value object from libs",
      file: `${modules}/tasks/domain/task/task.aggregate.ts`,
      source: `import { EmailVO } from "@repo/core/libs/value-objects/email.vo";`,
    },
    {
      title: "the tasks module imports another module's service",
      file: `${modules}/tasks/tasks.service.ts`,
      source: `import { MembersService } from "@repo/core/modules/members/members.service";`,
    },
    {
      title: "a file outside the modules imports a module value object",
      file: "/work/verdikt/packages/core/src/test-utils/members-testing.ts",
      source: `import { EmailVO } from "@repo/core/modules/members/domain/member/email.vo";`,
    },
  ],
  rejects: [
    {
      title: "the tasks module imports the members email value object",
      file: `${modules}/tasks/domain/task/task.aggregate.ts`,
      source: `import { EmailVO } from "@repo/core/modules/members/domain/member/email.vo";`,
      problems: [{ says: shared, line: 1, column: 1 }],
    },
    {
      title: "the tasks module climbs into members by a relative path",
      file: `${modules}/tasks/domain/task/task.aggregate.ts`,
      source: `import type { EmailVO } from "../../../members/domain/member/email.vo";`,
      problems: [{ says: shared }],
    },
  ],
});
