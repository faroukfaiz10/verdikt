import { suite } from "../../kit/cases.js";
import { noReactLazy as rule } from "./no-react-lazy.js";

const file = "/verdikt/apps/web/src/features/sidebar/sidebar.container.tsx";
const lazy = { says: /^React holds back what a Suspense boundary reveals/ };

suite(rule, {
  accepts: [
    {
      title: "a part loaded into a store of loaded-code",
      file,
      source: `import { loadedCode, loadedComponent } from "~/lib/loaded-code";
      const RowMenu = loadedComponent(loadedCode(() => import("~/features/sidebar/components/row-menu").then((module) => module.RowMenu), "row menu"));`,
    },
    {
      title: "a lazy imported from a router",
      file,
      source: `import { lazy } from "@tanstack/react-router";
      const Board = lazy(() => import("~/routes/board"));`,
    },
    {
      title: "a local lazy shadowing the React import",
      file,
      source: `import { lazy } from "react";
      function wrap() {
        const lazy = (load) => load;
        return lazy(() => null);
      }`,
    },
  ],
  rejects: [
    {
      title: "lazy imported from React",
      file,
      source: `import { lazy } from "react";
      const RowMenu = lazy(() => import("~/features/sidebar/components/row-menu"));`,
      problems: [lazy],
    },
    {
      title: "lazy called on a namespace import",
      file,
      source: `import * as React from "react";
      const TooltipHost = React.lazy(() => import("~/components/ui/tooltip-host"));`,
      problems: [lazy],
    },
    {
      title: "lazy imported from React under another name",
      file,
      source: `import { lazy as later } from "react";
      const Banner = later(() => import("~/features/server/components/compatibility-banner"));`,
      problems: [lazy],
    },
  ],
});
