import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TaskMeta } from "~/features/task-view/components/task-meta";

it("names the repo and the branch, then what the view adds after them", () => {
  const { container } = render(
    <TaskMeta repoName="platform" branch="ada/fix-the-login">
      <span>On</span>
    </TaskMeta>,
  );

  expect(container).toHaveTextContent(
    /^Repository platformBranch ada\/fix-the-loginOn$/,
  );
});

it("leaves out what the task does not have yet", () => {
  const { container } = render(<TaskMeta repoName="platform" branch={null} />);

  expect(container).toHaveTextContent(/^Repository platform$/);
  expect(screen.queryByText(/Branch/)).not.toBeInTheDocument();
});
