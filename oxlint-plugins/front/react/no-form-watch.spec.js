import { suite } from "../../kit/cases.js";
import { noFormWatch as rule } from "./no-form-watch.js";

const staleRead = {
  says: /react-hook-form's `useWatch\(\{ control, name \}\)`/,
};
const file = "/verdikt/apps/web/src/tasks/components/task-editor.tsx";

suite(rule, {
  accepts: [
    {
      title: "a field read through useWatch with the form control",
      file,
      source: `function TaskTitle({ control }) {
        const title = useWatch({ control, name: "title" });
        return <h2>{title}</h2>;
      }`,
    },
    {
      title: "a form destructured without its watch key",
      file,
      source: `function NewSession() {
        const { control, handleSubmit } = useForm();
        return <form onSubmit={handleSubmit(startSession)}><AgentPicker control={control} /></form>;
      }`,
    },
    {
      title: "a handler reached through a computed member",
      file,
      source: `function FlowActions({ steps, step }) {
        return <button onClick={() => steps[step]()}>run</button>;
      }`,
    },
    {
      title: "a bare watch parameter being called",
      file,
      source: `const replay = (watch) => watch("branch");`,
    },
    {
      title: "watch destructured from component parameters",
      file,
      source: `const WorktreeBadge = ({ watch }) => <span>{String(watch)}</span>;`,
    },
    {
      title: "a rest element alone in the pattern",
      file,
      source: `const { ...settings } = useForm();`,
    },
  ],
  rejects: [
    {
      title: "watch called on a form built with useForm",
      file,
      source: `function CommentBox() {
        const commentForm = useForm();
        const body = commentForm.watch("body");
        return <p>{body}</p>;
      }`,
      problems: [staleRead],
    },
    {
      title: "watch called on a form returned by a custom hook",
      file,
      source: `function AgentSettings() {
        const { form } = useAgentForm();
        const model = form.watch("model");
        return <code>{model}</code>;
      }`,
      problems: [staleRead],
    },
    {
      title: "a custom hook watching the whole form it receives",
      file,
      source: `function useFlowDraft(flowForm) {
        return flowForm.watch();
      }`,
      problems: [{ says: /`watch` reads this form field/, line: 2 }],
    },
    {
      title: "watch destructured from useForm and called",
      file,
      source: `function ArtefactUpload() {
        const { register, watch } = useForm();
        const kind = watch("kind");
        return <input {...register("kind")} data-kind={kind} />;
      }`,
      problems: [staleRead],
    },
    {
      title: "watch renamed while destructured from a form prop",
      file,
      source: `function BranchField({ worktreeForm }) {
        const { watch: readBranch } = worktreeForm;
        return <kbd>{readBranch("branch")}</kbd>;
      }`,
      problems: [staleRead],
    },
    {
      title: "watch written as a string key in the pattern",
      file,
      source: `const { "watch": follow } = sessionForm;`,
      problems: 1,
    },
    {
      title: "watch pulled out under a computed string key",
      file,
      source: `const { ["watch"]: trackAgent } = agentForm;`,
      problems: 1,
    },
    {
      title: "watch reached through an optional chain",
      file,
      source: `const status = panel.form?.watch("status");`,
      problems: 1,
    },
  ],
});
