import { suite } from "../../kit/cases.js";
import { busResultIsInferred as rule } from "./bus-result-is-inferred.js";

const file =
  "/work/verdikt/apps/server/src/health/queries/get-health.controller.ts";
const says = {
  typedExecute: /^`execute` takes no type arguments/,
  annotatedResult: /^Leave the result of `execute` unannotated/,
  castResult: /^Do not cast the result of `execute`/,
};

suite(rule, {
  accepts: [
    {
      title: "a result left to inference",
      file,
      source:
        "const health = await this.queryBus.execute(new GetHealthQuery());\n",
    },
    {
      title: "a result passed straight to a mapper",
      file,
      source:
        "const info = toHostInfo(await context.queryBus.execute(new GetHostInfoQuery()));\n",
    },
    {
      title: "a command bus held in a local",
      file,
      source: "await commandBus.execute(new OpenTerminalCommand(input));\n",
    },
    {
      title: "an annotated call to an execute that is not a bus",
      file,
      source: "const done: boolean = await handler.execute(query);\n",
    },
    {
      title: "the method's own return type",
      file,
      source:
        "class C { async run(): Promise<Health> { return this.queryBus.execute(new GetHealthQuery()); } }\n",
    },
  ],
  rejects: [
    {
      title: "type arguments on execute",
      file,
      source:
        "await queryBus.execute<GetHealthQuery, GetHealthResponseDto>(new GetHealthQuery());\n",
      problems: [{ says: says.typedExecute }],
    },
    {
      title: "an annotated result",
      file,
      source:
        "const health: GetHealthResponseDto = await this.queryBus.execute(new GetHealthQuery());\n",
      problems: [{ says: says.annotatedResult }],
    },
    {
      title: "an annotated promise",
      file,
      source:
        "const health: Promise<Health> = this.queryBus.execute(new GetHealthQuery());\n",
      problems: [{ says: says.annotatedResult }],
    },
    {
      title: "a cast result",
      file,
      source:
        "const health = (await context.queryBus.execute(new GetHealthQuery())) as Health;\n",
      problems: [{ says: says.castResult }],
    },
    {
      title: "a cast promise",
      file,
      source:
        "const health = commandBus.execute(new OpenTerminalCommand()) as Promise<null>;\n",
      problems: [{ says: says.castResult }],
    },
    {
      title: "a satisfies on the result",
      file,
      source:
        "const health = (await queryBus.execute(new GetHealthQuery())) satisfies Health;\n",
      problems: [{ says: says.castResult }],
    },
  ],
});
