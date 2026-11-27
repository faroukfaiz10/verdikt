import { suite } from "../../kit/cases.js";
import { noLeakedConditionalRendering as rule } from "./no-leaked-conditional-rendering.js";

const file = "/verdikt/apps/web/src/sessions/components/session-list.tsx";
const countFragment = "is a count, not a boolean";
const textualFragment = "is a number or a string, not a boolean";

function literally(text) {
  return [...text]
    .map((char) => ("\\^$.*+?()[]{}|/".includes(char) ? `\\${char}` : char))
    .join("");
}

function asCount(replacement) {
  return {
    says: new RegExp(
      `${countFragment}[^]*'${literally(replacement)} && \\.\\.\\.'`,
    ),
  };
}

function asTextual(replacement) {
  return {
    says: new RegExp(
      `${textualFragment}[^]*'${literally(replacement)} && \\.\\.\\.'`,
    ),
  };
}

const anyCount = { says: new RegExp(countFragment) };
const anyTextual = { says: new RegExp(textualFragment) };

suite(rule, {
  accepts: [
    {
      title: "a boolean prop guarding a child",
      file,
      source: `const Spinner = ({ running }) => <aside>{running && <Dots />}</aside>;`,
    },
    {
      title: "a length compared to zero before rendering",
      file,
      source: `const Sessions = ({ sessions }) => <main>{sessions.length > 0 && <SessionRows sessions={sessions} />}</main>;`,
    },
    {
      title: "a string wrapped in Boolean before rendering",
      file,
      source: `const Branch = ({ branch }) => <p>{Boolean(branch) && <code>{branch}</code>}</p>;`,
    },
    {
      title: "a length used as the test of a ternary",
      file,
      source: `const Comments = ({ comments }) => <section>{comments.length ? <Thread items={comments} /> : null}</section>;`,
    },
    {
      title: "an object prop guarding a child",
      file,
      source: `const Owner = ({ agent }) => <div>{agent && <AgentName agent={agent} />}</div>;`,
    },
    {
      title: "length guards kept out of JSX children",
      file,
      source: `function Pager({ tasks }) {
        const hasMore = tasks.length && "more";
        return <Nav more={hasMore} hint={tasks.length && "tasks"} />;
      }`,
    },
    {
      title: "two boolean props joined with or",
      file,
      source: `const Alert = ({ failed, stalled }) => <header>{(failed || stalled) && <Warning />}</header>;`,
    },
    {
      title: "two optional flags joined with nullish coalescing",
      file,
      source: `const Note = ({ pinned, starred }) => <p>{(pinned ?? starred) && <Star />}</p>;`,
    },
    {
      title: "a negated length",
      file,
      source: `const Empty = ({ artefacts }) => <div>{!artefacts.length && <NoArtefacts />}</div>;`,
    },
    {
      title: "an empty expression container",
      file,
      source: `const Blank = () => <div>{}</div>;`,
    },
    {
      title: "a container holding only a comment",
      file,
      source: `const Pending = () => <div>{/* soon */}</div>;`,
    },
    {
      title: "a length guard returned outside any JSX",
      file,
      source: `function firstStep({ steps }) { return steps.length && <Step />; }`,
    },
    {
      title: "a length read through a computed key",
      file,
      source: `const Lookup = ({ flows }) => <div>{flows["length"] && <Row />}</div>;`,
    },
    {
      title: "a function parameter of unknown type",
      file,
      source: `function Tally({ total }) { return <div>{total && <Row />}</div>; }`,
    },
    {
      title: "a length copied into a let binding",
      file,
      source: `function Queue({ jobs }) { let size = jobs.length; return <div>{size && <Row />}</div>; }`,
    },
    {
      title: "a bitwise or between two props",
      file,
      source: `const Mask = ({ read, write }) => <div>{(read | write) && <Row />}</div>;`,
    },
    {
      title: "typeof applied to a length",
      file,
      source: `const Kind = ({ runs }) => <div>{typeof runs.length && <Row />}</div>;`,
    },
  ],
  rejects: [
    {
      title: "a length guard rendered in a div",
      file,
      source: `const Sessions = ({ sessions }) => <main>{sessions.length && <SessionRows />}</main>;`,
      fixed: `const Sessions = ({ sessions }) => <main>{sessions.length > 0 && <SessionRows />}</main>;`,
      problems: [asCount("sessions.length > 0")],
    },
    {
      title: "a size guard rendered in a fragment",
      file,
      source: `const Labels = ({ labels }) => <>{labels.size && <LabelCloud />}</>;`,
      fixed: `const Labels = ({ labels }) => <>{labels.size > 0 && <LabelCloud />}</>;`,
      problems: [asCount("labels.size > 0")],
    },
    {
      title: "an empty string literal as guard",
      file,
      source: `const Never = () => <div>{"" && <Ghost />}</div>;`,
      fixed: `const Never = () => <div>{Boolean("") && <Ghost />}</div>;`,
      problems: [asTextual('Boolean("")')],
    },
    {
      title: "a Number call as guard",
      file,
      source: `const Retries = ({ raw }) => <div>{Number(raw) && <RetryBadge />}</div>;`,
      fixed: `const Retries = ({ raw }) => <div>{Boolean(Number(raw)) && <RetryBadge />}</div>;`,
      problems: [asTextual("Boolean(Number(raw))")],
    },
    {
      title: "an indexOf call as guard",
      file,
      source: `const Match = ({ log }) => <div>{log.indexOf("error") && <Highlight />}</div>;`,
      fixed: `const Match = ({ log }) => <div>{Boolean(log.indexOf("error")) && <Highlight />}</div>;`,
      problems: [asTextual('Boolean(log.indexOf("error"))')],
    },
    {
      title: "an optionally chained length",
      file,
      source: `const Review = ({ flow }) => <div>{flow?.length && <ReviewPanel />}</div>;`,
      fixed: `const Review = ({ flow }) => <div>{Boolean(flow?.length) && <ReviewPanel />}</div>;`,
      problems: [asTextual("Boolean(flow?.length)")],
    },
    {
      title: "a const alias of a length",
      file,
      source: `function Worktrees({ worktrees }) {
        const open = worktrees.length;
        return <div>{open && <WorktreeMap />}</div>;
      }`,
      fixed: `function Worktrees({ worktrees }) {
        const open = worktrees.length;
        return <div>{open > 0 && <WorktreeMap />}</div>;
      }`,
      problems: [asCount("open > 0")],
    },
    {
      title: "a length in the middle of an and chain",
      file,
      source: `const Files = ({ ready, artefacts }) => <div>{ready && artefacts.length && <ArtefactList />}</div>;`,
      fixed: `const Files = ({ ready, artefacts }) => <div>{ready && artefacts.length > 0 && <ArtefactList />}</div>;`,
      problems: [asCount("artefacts.length > 0")],
    },
    {
      title: "a length guard inside a ternary branch",
      file,
      source: `const Thread = ({ expanded, replies }) => <div>{expanded ? replies.length && <Replies /> : null}</div>;`,
      fixed: `const Thread = ({ expanded, replies }) => <div>{expanded ? replies.length > 0 && <Replies /> : null}</div>;`,
      problems: [asCount("replies.length > 0")],
    },
    {
      title: "two lengths joined with or in parentheses",
      file,
      source: `const Inbox = ({ mentions, replies }) => <div>{(mentions.length || replies.length) && <Unread />}</div>;`,
      fixed: `const Inbox = ({ mentions, replies }) => <div>{(mentions.length || replies.length) > 0 && <Unread />}</div>;`,
      problems: [asCount("(mentions.length || replies.length) > 0")],
    },
    {
      title: "a length coalesced into a Number call",
      file,
      source: `const Budget = ({ steps, cap }) => <div>{(steps.length ?? Number(cap)) && <Meter />}</div>;`,
      fixed: `const Budget = ({ steps, cap }) => <div>{Boolean(steps.length ?? Number(cap)) && <Meter />}</div>;`,
      problems: [asTextual("Boolean(steps.length ?? Number(cap))")],
    },
    {
      title: "two lengths joined with or behind a non-null assertion",
      file,
      source: `const Review = ({ notes, flags }) => <div>{(notes.length || flags.length)! && <ReviewBadge />}</div>;`,
      fixed: `const Review = ({ notes, flags }) => <div>{((notes.length || flags.length)!) > 0 && <ReviewBadge />}</div>;`,
      problems: [asCount("((notes.length || flags.length)!) > 0")],
    },
    {
      title: "a length coalesced into a Number call inside a cast",
      file,
      source: `const Retry = ({ runs, limit }) => <div>{((runs.length ?? Number(limit)) as number) && <RetryHint />}</div>;`,
      fixed: `const Retry = ({ runs, limit }) => <div>{Boolean((runs.length ?? Number(limit)) as number) && <RetryHint />}</div>;`,
      problems: [
        asTextual("Boolean((runs.length ?? Number(limit)) as number)"),
      ],
    },
    {
      title: "a boolean or a length in parentheses",
      file,
      source: `const Drafts = ({ forced, drafts }) => <div>{(forced || drafts.length) && <DraftTray />}</div>;`,
      fixed: `const Drafts = ({ forced, drafts }) => <div>{(forced || drafts.length) > 0 && <DraftTray />}</div>;`,
      problems: [asCount("(forced || drafts.length) > 0")],
    },
    {
      title: "a subtraction as guard",
      file,
      source: `const Quota = ({ limit, spent }) => <div>{limit - spent && <QuotaBar />}</div>;`,
      fixed: `const Quota = ({ limit, spent }) => <div>{Boolean(limit - spent) && <QuotaBar />}</div>;`,
      problems: [asTextual("Boolean(limit - spent)")],
    },
    {
      title: "a template literal as guard",
      file,
      source:
        "const Greeting = ({ agent }) => <div>{`${agent}` && <Wave />}</div>;",
      fixed:
        "const Greeting = ({ agent }) => <div>{Boolean(`${agent}`) && <Wave />}</div>;",
      problems: [anyTextual],
    },
    {
      title: "a literal zero as guard",
      file,
      source: `const Zero = () => <div>{0 && <Ghost />}</div>;`,
      fixed: `const Zero = () => <div>{0 > 0 && <Ghost />}</div>;`,
      problems: [anyCount],
    },
    {
      title: "a fractional literal as guard",
      file,
      source: `const Ratio = () => <div>{0.25 && <Gauge />}</div>;`,
      fixed: `const Ratio = () => <div>{Boolean(0.25) && <Gauge />}</div>;`,
      problems: [anyTextual],
    },
    {
      title: "a bigint literal as guard",
      file,
      source: `const Tokens = () => <div>{42n && <Counter />}</div>;`,
      fixed: `const Tokens = () => <div>{Boolean(42n) && <Counter />}</div>;`,
      problems: [anyTextual],
    },
    {
      title: "a negated number as guard",
      file,
      source: `const Offset = ({ delta }) => <div>{-delta && <Row />}</div>;`,
      fixed: `const Offset = ({ delta }) => <div>{Boolean(-delta) && <Row />}</div>;`,
      problems: [anyTextual],
    },
    {
      title: "a parenthesised length",
      file,
      source: `const Steps = ({ steps }) => <div>{(steps.length) && <Row />}</div>;`,
      fixed: `const Steps = ({ steps }) => <div>{(steps.length > 0) && <Row />}</div>;`,
      problems: [anyCount],
    },
    {
      title: "a length cast with as",
      file,
      source: `const Runs = ({ runs }) => <div>{(runs.length as number) && <Row />}</div>;`,
      fixed: `const Runs = ({ runs }) => <div>{(runs.length as number > 0) && <Row />}</div>;`,
      problems: [anyCount],
    },
    {
      title: "two count guards, one nested in a ternary",
      file,
      source: `const Board = ({ tasks, open, agents }) => <div>{tasks.length && (open ? agents.size && <Row /> : null)}</div>;`,
      fixed: `const Board = ({ tasks, open, agents }) => <div>{tasks.length > 0 && (open ? agents.size > 0 && <Row /> : null)}</div>;`,
      problems: [anyCount, anyCount],
    },
    {
      title: "a length reached through two const aliases",
      file,
      source: `function Backlog({ tasks }) {
        const pending = tasks.length;
        const shown = pending;
        return <div>{shown && <Row />}</div>;
      }`,
      fixed: `function Backlog({ tasks }) {
        const pending = tasks.length;
        const shown = pending;
        return <div>{shown > 0 && <Row />}</div>;
      }`,
      problems: [anyCount],
    },
    {
      title: "a search call as guard",
      file,
      source: `const Grep = ({ output }) => <div>{output.search(/fail/) && <Row />}</div>;`,
      fixed: `const Grep = ({ output }) => <div>{Boolean(output.search(/fail/)) && <Row />}</div>;`,
      problems: [{ says: new RegExp(textualFragment), line: 1, column: 36 }],
    },
  ],
});
