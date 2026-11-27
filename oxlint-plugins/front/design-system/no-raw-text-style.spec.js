import { fileURLToPath } from "node:url";

import { suite } from "../../kit/cases.js";
import { noRawTextStyle } from "./no-raw-text-style.js";

const fixtureSource = fileURLToPath(
  new URL("./fixtures/src/", import.meta.url),
);
const agentRow = `${fixtureSource}features/agents/components/agent-row.tsx`;
const roleFreeApp =
  "/opt/verdikt/apps/tray/src/features/sessions/components/session-chip.tsx";

const fullScaleListing =
  "None of the roles has this size: `text-4xl` (`text-display`), `text-2xl` (`text-section`), `text-lg` (`text-heading`), `text-base` (`text-intro`, `text-intro-bold`), `text-sm` (`text-body`, `text-body-muted`, `text-tally`, `text-label`, `text-mono`, `text-mono-bold`), `text-xs` (`text-fine`, `text-overline`), `text-3xl` (`text-metric`); choose the nearest.";

function inOrder(...fragments) {
  return new RegExp(fragments.map(escapeRegExp).join("[\\s\\S]*"));
}

function endingWith(...fragments) {
  return new RegExp(`${fragments.map(escapeRegExp).join("[\\s\\S]*")}$`);
}

const accepted = (title, source) => ({ title, file: agentRow, source });
const rejected = (title, source, says) => ({
  title,
  file: agentRow,
  source,
  problems: [{ says }],
});

const loneSize = (title, source, token, ...roles) =>
  rejected(title, source, inOrder(`\`${token}\` is written by hand`, ...roles));
const sizeWithNoRole = (title, source, token) =>
  rejected(
    title,
    source,
    inOrder(
      `\`${token}\` is written by hand`,
      "None of the roles has this size",
      "choose the nearest",
    ),
  );
const greySize = (title, source, advice) =>
  rejected(
    title,
    source,
    endingWith(
      "A text size and a grey colour are written by hand",
      `Use ${advice}.`,
    ),
  );
const sizeOverRole = (title, source, role) =>
  rejected(
    title,
    source,
    inOrder(`A text size is added next to the \`${role}\` role`),
  );
const greyedBody = (title, source) =>
  rejected(
    title,
    source,
    inOrder("`text-body` is turned grey by hand", "Use `text-body-muted`."),
  );

suite(noRawTextStyle, {
  accepts: [
    accepted(
      "a muted body paragraph with a margin",
      `export const TaskNote = () => <p className="mb-3 text-body-muted">queued</p>;`,
    ),
    accepted(
      "a grey colour with no size",
      `export const IdleMark = () => <span className="text-muted-foreground">idle</span>;`,
    ),
    accepted(
      "a body input with a grey placeholder variant",
      `export const CommentInput = () => <input className="text-body placeholder:text-muted-foreground" />;`,
    ),
    accepted(
      "a fine-print role with a size hidden behind a group variant",
      `export const BranchTag = () => <small className="text-fine group-data-[active]:text-[12px]" />;`,
    ),
    accepted(
      "cn choosing between two roles",
      `export const FlowSummary = ({ wide }) => <p className={cn("max-w-md", wide ? "text-intro" : "text-body")} />;`,
    ),
    accepted(
      "cn with a muted role, a gated layout class and a keyed margin",
      `export const SessionHint = ({ open }) => <p className={cn("text-body-muted", open && "flex", { "mt-2": true })} />;`,
    ),
    accepted(
      "a mono role dimmed to grey",
      `export const CommitHash = () => <code className="text-mono text-muted-foreground" />;`,
    ),
    accepted(
      "a tally role dimmed to grey",
      `export const RunCount = () => <b className="text-tally text-muted-foreground" />;`,
    ),
    accepted(
      "a fine-print role with an arbitrary line height",
      `export const ArtefactMeta = () => <small className="text-fine leading-[17px]" />;`,
    ),
    accepted(
      "a body role with a typed colour value",
      `export const AgentQuote = () => <p className="text-body text-[color:var(--chart-3)]" />;`,
    ),
    accepted(
      "a body role with a variable colour",
      `export const TaskLine = () => <p className="text-body text-[var(--task-ink)]" />;`,
    ),
    accepted(
      "a body role with a hex colour",
      `export const ReviewLine = () => <p className="text-body text-[#2b2b2b]" />;`,
    ),
    accepted(
      "a body role with an rgb colour",
      `export const FlowLine = () => <p className="text-body text-[rgb(50,50,50)]" />;`,
    ),
    accepted(
      "a body role with an oklch colour",
      `export const SessionLine = () => <p className="text-body text-[oklch(0.35_0.01_250)]" />;`,
    ),
    accepted(
      "a body role with a colour variable whose name reads like a size",
      `export const WorktreeLine = () => <p className="text-body text-[color:var(--size-xl)]" />;`,
    ),
    accepted(
      "a cva whose variants pick between roles",
      `export const noteVariants = cva("mt-1", { variants: { tone: { plain: "text-body", quiet: "text-body-muted" } } });`,
    ),
    accepted(
      "an attribute that holds no classes",
      `export const SessionSlot = () => <Slot title="text-sm text-muted-foreground" />;`,
    ),
    accepted(
      "a variants call given a role",
      `export const AgentNote = () => <p className={noteVariants({ className: "text-body-muted" })} />;`,
    ),
  ],
  rejects: [
    loneSize(
      "an extra small timestamp with a weight",
      `export const RunTime = () => <time className="text-xs font-semibold" />;`,
      "text-xs",
      "`text-fine`",
      "`text-overline`",
    ),
    loneSize(
      "a small size inside cn with a forwarded class",
      `export const TaskCell = ({ className }) => <td className={cn("w-40", "text-sm", className)} />;`,
      "text-sm",
      "`text-body`",
      "`text-label`",
    ),
    loneSize(
      "a base size gated in cn",
      `export const FlowIntro = ({ expanded }) => <p className={cn("grid", expanded && "text-base")} />;`,
      "text-base",
      "`text-intro`",
      "`text-intro-bold`",
    ),
    loneSize(
      "a large size in a module constant",
      `export const sessionHeading = "text-lg tracking-wide";`,
      "text-lg",
      "`text-heading`",
    ),
    loneSize(
      "a 2xl heading",
      `export const WorktreeHeading = () => <h2 className="text-2xl">trees</h2>;`,
      "text-2xl",
      "`text-section`",
    ),
    loneSize(
      "a 4xl heading with a weight",
      `export const AgentHero = () => <h1 className="text-4xl font-black" />;`,
      "text-4xl",
      "`text-display`",
    ),
    rejected(
      "a 5xl size no role matches",
      `export const FlowSplash = () => <h1 className="text-5xl" />;`,
      inOrder("`text-5xl` is written by hand", fullScaleListing),
    ),
    rejected(
      "a 3xl count that only the metric role matches",
      `export const MergedCount = () => <strong className="text-3xl font-bold" />;`,
      endingWith("`text-3xl` is written by hand", "Use `text-metric`."),
    ),
    rejected(
      "an arbitrary pixel size",
      `export const BranchCaption = () => <span className="text-[15px]" />;`,
      inOrder(
        "`text-[15px]` is written by hand",
        "None of the roles has this size",
        "`text-sm` (`text-body`, `text-body-muted`",
        "`text-xs` (`text-fine`, `text-overline`)",
        "choose the nearest",
      ),
    ),
    sizeWithNoRole(
      "a min() size beside a leading class",
      `export const TaskBanner = () => <h1 className="leading-tight text-[min(2.5rem,12cqi)]" />;`,
      "text-[min(2.5rem,12cqi)]",
    ),
    sizeWithNoRole(
      "a typed length",
      `export const AgentLabel = () => <p className="text-[length:13px]" />;`,
      "text-[length:13px]",
    ),
    sizeWithNoRole(
      "a viewport width size",
      `export const SessionWide = () => <p className="text-[3.1vw]" />;`,
      "text-[3.1vw]",
    ),
    sizeWithNoRole(
      "a typed length variable",
      `export const FlowTitle = () => <p className="text-[length:var(--flow-title)]" />;`,
      "text-[length:var(--flow-title)]",
    ),
    sizeWithNoRole(
      "a typed percentage variable",
      `export const CommentSmall = () => <p className="text-[percentage:var(--comment-scale)]" />;`,
      "text-[percentage:var(--comment-scale)]",
    ),
    sizeWithNoRole(
      "a percentage size",
      `export const ArtefactName = () => <p className="text-[85%]" />;`,
      "text-[85%]",
    ),
    sizeWithNoRole(
      "a dynamic viewport size",
      `export const TaskTall = () => <p className="text-[2.2dvh]" />;`,
      "text-[2.2dvh]",
    ),
    sizeWithNoRole(
      "a container size",
      `export const WorktreeFit = () => <p className="text-[5cqb]" />;`,
      "text-[5cqb]",
    ),
    sizeWithNoRole(
      "a line-height unit size",
      `export const ReviewLh = () => <p className="text-[1.2lh]" />;`,
      "text-[1.2lh]",
    ),
    sizeWithNoRole(
      "a point size in capitals",
      `export const AgentPrint = () => <p className="text-[11PT]" />;`,
      "text-[11PT]",
    ),
    sizeWithNoRole(
      "a leading-dot em size",
      `export const SessionEm = () => <p className="text-[.85em]" />;`,
      "text-[.85em]",
    ),
    sizeWithNoRole(
      "a clamp size",
      `export const FlowFluid = () => <p className="text-[clamp(0.9rem,1.5vw,1.4rem)]" />;`,
      "text-[clamp(0.9rem,1.5vw,1.4rem)]",
    ),
    sizeWithNoRole(
      "a calc size",
      `export const TaskCalc = () => <p className="text-[calc(0.8rem+1px)]" />;`,
      "text-[calc(0.8rem+1px)]",
    ),
    sizeWithNoRole(
      "a relative keyword size",
      `export const CommentLarger = () => <p className="text-[larger]" />;`,
      "text-[larger]",
    ),
    sizeWithNoRole(
      "an exponent pixel size",
      `export const ArtefactExp = () => <p className="text-[2e1px]" />;`,
      "text-[2e1px]",
    ),
    sizeWithNoRole(
      "an absolute keyword size",
      `export const AgentHuge = () => <p className="text-[xx-large]" />;`,
      "text-[xx-large]",
    ),
    {
      title: "a size in an app without a stylesheet",
      file: roleFreeApp,
      source: `export const SessionChip = () => <p className="text-sm" />;`,
      problems: [
        {
          says: inOrder(
            "`text-sm` is written by hand",
            "Pick the matching text role from `src/index.css`.",
          ),
        },
      ],
    },
    {
      title: "a size in a Windows app without a stylesheet",
      file: `C:${roleFreeApp.replaceAll("/", "\\")}`,
      source: `export const SessionChip = () => <p className="text-sm" />;`,
      problems: [
        { says: inOrder("Pick the matching text role from `src/index.css`.") },
      ],
    },
    loneSize(
      "a size with a line height",
      `export const CommentBody = () => <p className="text-sm/5" />;`,
      "text-sm/5",
      "`text-body`",
    ),
    loneSize(
      "a ternary between a size and a grey",
      `export const TaskState = ({ done }) => <p className={cn("px-1", done ? "text-sm" : "text-muted-foreground")} />;`,
      "text-sm",
      "`text-body`",
    ),
    loneSize(
      "a ternary between an object keyed by a size and one keyed by a grey",
      `export const AgentState = ({ busy }) => <p className={cn(busy ? { "text-sm": true } : { "text-muted-foreground": true })} />;`,
      "text-sm",
      "`text-body`",
    ),
    greySize(
      "a small grey caption",
      `export const SessionAside = () => <p className="text-sm text-muted-foreground" />;`,
      "`text-body-muted`",
    ),
    greySize(
      "layout classes with an extra small grey text",
      `export const FlowFooter = () => <p className="flex items-center text-xs text-muted-foreground" />;`,
      "`text-fine` or `text-overline`",
    ),
    rejected(
      "an arbitrary pixel grey uppercase label",
      `export const WorktreeKicker = () => <p className="text-[9px] uppercase text-muted-foreground/70" />;`,
      endingWith(
        "A text size and a grey colour are written by hand",
        "Use whichever grey role is nearest: `text-body-muted`, `text-fine` or `text-overline`.",
      ),
    ),
    greySize(
      "a size and a grey as separate cn arguments",
      `export const ReviewMeta = () => <p className={cn("text-xs", "text-muted-foreground")} />;`,
      "`text-fine` or `text-overline`",
    ),
    greySize(
      "a size and a translucent foreground gated together",
      `export const TaskEta = ({ late }) => <p className={cn("inline-block", late && "text-sm text-foreground/50")} />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a ternary whose grey branch meets the size",
      `export const AgentStatus = ({ live }) => <p className={cn("h-5 text-sm", live ? "text-foreground" : "text-muted-foreground")} />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a ternary between a grey palette colour and nothing",
      `export const ArtefactSize = ({ stale }) => <p className={cn("text-xs", stale ? "text-neutral-500" : "")} />;`,
      "`text-fine` or `text-overline`",
    ),
    greySize(
      "a gated grey palette colour with an opacity",
      `export const CommentAge = ({ old }) => <p className={cn("text-sm", old && "text-stone-400/80")} />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a grey keyed in an object",
      `export const FlowStepLabel = ({ skipped }) => <p className={cn("text-xs", { "text-muted-foreground": skipped })} />;`,
      "`text-fine` or `text-overline`",
    ),
    greySize(
      "one object key holding both a size and a grey",
      `export const SessionMuted = ({ paused }) => <p className={cn({ "text-sm text-muted-foreground": paused })} />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a grey size in a module constant",
      `export const draftLabel = "text-xs text-zinc-500";`,
      "`text-fine` or `text-overline`",
    ),
    sizeOverRole(
      "a gated size over a muted role",
      `export const TaskDetail = ({ zoomed }) => <p className={cn("text-body-muted", zoomed && "text-lg")} />;`,
      "text-body-muted",
    ),
    sizeOverRole(
      "a size over the metric role",
      `export const CostFigure = () => <b className="text-metric text-xl" />;`,
      "text-metric",
    ),
    sizeOverRole(
      "a size over a muted role in one string",
      `export const BranchNote = () => <p className="text-body-muted text-xs" />;`,
      "text-body-muted",
    ),
    sizeOverRole(
      "a role and a size as two cn arguments",
      `export const AgentBio = () => <p className={cn("text-body", "text-lg")} />;`,
      "text-body",
    ),
    greyedBody(
      "a body role dimmed in one branch of a ternary",
      `export const CommentText = ({ hidden }) => <p className={cn("text-body", hidden ? "text-muted-foreground" : "mt-2")} />;`,
    ),
    greyedBody(
      "a body role dimmed in one string",
      `export const TaskBlurb = () => <p className="text-body text-muted-foreground" />;`,
    ),
    greyedBody(
      "a body role and a grey as two cn arguments",
      `export const FlowBlurb = () => <p className={cn("text-body", "text-muted-foreground")} />;`,
    ),
    greySize(
      "a cva size base turned grey by one variant",
      `export const tagVariants = cva("text-xs", { variants: { tone: { quiet: "text-muted-foreground", loud: "font-bold" } } });`,
      "`text-fine` or `text-overline`",
    ),
    sizeOverRole(
      "a cva role base given a size by one variant",
      `export const noteVariants = cva("text-body", { variants: { size: { lg: "text-lg", md: "" } } });`,
      "text-body",
    ),
    greyedBody(
      "a tv slot dimming a body role",
      `export const card = tv({ slots: { root: "p-4", hint: "text-body text-muted-foreground" } });`,
    ),
    greySize(
      "a size and a grey passed through a variants call",
      `export const ReviewTag = () => <p className={tagVariants({ className: cn("text-xs", "text-muted-foreground") })} />;`,
      "`text-fine` or `text-overline`",
    ),
    greySize(
      "a size and a grey as two twMerge arguments",
      `export const TaskAge = () => <p className={twMerge("text-sm", "text-muted-foreground")} />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a grey size in a ClassName key of a call argument",
      `export const notifySaved = () => notify({ title: "Saved", titleClassName: "text-xs text-muted-foreground" });`,
      "`text-fine` or `text-overline`",
    ),
    greySize(
      "a grey size in a ClassName prop",
      `export const AgentField = () => <Field labelClassName="text-sm text-muted-foreground" />;`,
      "`text-body-muted`",
    ),
    greySize(
      "a template literal whose interpolated branch greys a size",
      'export const FlowStep = ({ idle }) => <p className={`text-sm ${idle ? "text-muted-foreground" : ""}`} />;',
      "`text-body-muted`",
    ),
    greyedBody(
      "a body role dimmed in a module map of classes",
      `export const tones = { live: "text-body", idle: "text-body text-muted-foreground" };`,
    ),
    loneSize(
      "an important size",
      `export const BranchBadge = () => <span className="!text-xs" />;`,
      "text-xs",
      "`text-fine`",
    ),
  ],
});

function escapeRegExp(text) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
