import { moduleSourceVisitors } from "../../kit/module-sources.js";
import { segments } from "../../kit/paths.js";

const requestDtoSource = /\.request\.dto(\.[cm]?[jt]s)?$/;
const allowedImporter =
  /\.(controller|request\.dto|spec|e2e-spec|integration-spec)\.ts$/;

export const requestDtoStaysAtTheHttpEdge = {
  id: "request-dto-stays-at-the-http-edge",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow a *.request.dto.ts file to be imported only by a *.controller.ts, a spec or another *.request.dto.ts.",
    },
    schema: [],
    messages: {
      leaked:
        "`{{source}}` is a request DTO, the shape of an HTTP body, and only a `*.controller.ts`, a spec or another `*.request.dto.ts` may import it. Past the controller the request is a command or a query: have the controller copy the fields it needs into the command or query it dispatches, and depend on that class instead.",
    },
  },
  create(context) {
    const fileName = segments(context.filename).at(-1) ?? "";
    if (allowedImporter.test(fileName)) return {};
    return moduleSourceVisitors((node, source) => {
      if (requestDtoSource.test(source))
        context.report({ node, messageId: "leaked", data: { source } });
    });
  },
};
