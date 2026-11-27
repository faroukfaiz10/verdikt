import { createLazyFileRoute } from "@tanstack/react-router";

import { DefaultEditorContainer } from "~/features/settings/default-editor.container";

export const Route = createLazyFileRoute("/settings/editor")({
  component: DefaultEditorContainer,
});
