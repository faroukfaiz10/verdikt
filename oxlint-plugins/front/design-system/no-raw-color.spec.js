import { suite } from "../../kit/cases.js";
import { noRawColor } from "./no-raw-color.js";

const sessionCard =
  "apps/web/src/features/sessions/components/session-card.tsx";
const byHand = /A colour is written by hand here/;

const accepted = (title, source) => ({ title, file: sessionCard, source });
const rejected = (title, source, column) => ({
  title,
  file: sessionCard,
  source,
  problems: [
    column === undefined ? { says: byHand } : { says: byHand, column },
  ],
});

suite(noRawColor, {
  accepts: [
    accepted(
      "a session card styled with theme tokens only",
      `export const SessionCard = () => <article className="bg-card text-card-foreground lg:focus:bg-accent/30 text-success">live</article>;`,
    ),
    accepted(
      "a chart series coloured through a chart variable",
      `export const flowSeries = { completed: { label: "Completed flows", color: "var(--chart-2)" } };`,
    ),
    accepted(
      "a colour mix of two theme variables",
      `export const AgentHalo = () => <span className="text-[color-mix(in_oklch,var(--accent)_60%,var(--background))]" />;`,
    ),
    accepted(
      "colour-named utilities holding sizes and property lists",
      `export const DiffGutter = () => <pre className="text-[12px] ring-[1px] border-[4px] transition-[color,background-color] shadow-[0_1px_3px_var(--border)]" />;`,
    ),
    accepted(
      "hue words used only inside variants",
      `export const WorktreeTab = () => <li className="[&_.teal]:underline data-[mode=white]:italic" />;`,
    ),
    accepted(
      "a hex value matched by an attribute selector in a variant",
      `export const ArtefactSwatch = () => <i className="[&[data-swatch='#c0ffee']]:text-primary" />;`,
    ),
    accepted(
      "an attribute selector with a hex value in a constant",
      `export const taskIconClass = '[&_[stroke="#bada55"]]:stroke-muted-foreground';`,
    ),
    accepted(
      "links with fragments and an anchor that is not hex",
      `export const helpLinks = ["/docs/agents#handoff", "https://verdikt.dev/flows#retries", "#worktrees"];`,
    ),
    accepted(
      "words that only look like colour functions or palette classes",
      `export const lookalikes = ["watercolor(", "decollab(", "text-cyan", "bg-rose-pale", "border-lime-bright"];`,
    ),
    accepted(
      "colour words outside colour slots",
      `export const ReviewBadge = () => <><Badge tone="red" label="white" title="Navy" />olive<b>{"teal"}</b></>;\nexport const reviewMeta = { title: "salmon", variant: "crimson" };`,
    ),
    accepted(
      "keywords that are not named colours",
      `export const CommentIcon = () => <svg fill="none" stroke="currentColor" color="inherit"><path fill="transparent" /></svg>;\nexport const quietLook = { color: "currentcolor", background: "transparent", borderColor: "initial", outline: "unset", textShadow: "none" };`,
    ),
    accepted(
      "theme variables in style objects and svg slots",
      'export const AgentPulse = ({ busy }) => <div style={{ color: "var(--primary)", boxShadow: "0 0 8px var(--ring)", background: `var(--card)` }}><svg><path fill="url(#indigo-glow)" stroke={busy ? "var(--chart-4)" : "var(--muted)"} /></svg></div>;',
    ),
    accepted(
      "colour words inside image urls",
      `export const sessionBackdrops = [{ background: "url('/backdrops/red-dawn.png') center" }, { backgroundImage: "url(/backdrops/plum.svg)" }, { background: 'url("/backdrops/sky (dark).png") top' }, { background: "url(/backdrops/gold\\\\).png) left" }];`,
    ),
    accepted(
      "colour-looking values under non-colour properties",
      `export const flowFrame = { borderStyle: "dashed", borderRadius: "sienna", textAlign: "start" };`,
    ),
    accepted(
      "a side-effect import whose path looks like a colour function",
      `import "./palettes/rgb(var(--y)).css";\nexport const paletteReady = true;`,
    ),
  ],
  rejects: [
    rejected(
      "a palette text colour on a task title",
      `export const TaskTitle = () => <h3 className="text-indigo-600">task</h3>;`,
    ),
    rejected(
      "a palette background behind two variants with an opacity",
      `export const WorktreeRow = () => <tr className="py-2 dark:focus:bg-cyan-100/50" />;`,
    ),
    rejected(
      "an important palette ring at the darkest shade",
      `export const AgentFocus = () => <a className="!ring-rose-950" />;`,
    ),
    rejected(
      "black with an opacity behind a dialog",
      `export const SessionScrim = () => <div className="bg-black/40" />;`,
    ),
    rejected(
      "plain white text",
      `export const FlowHeading = () => <h2 className="text-white" />;`,
    ),
    rejected(
      "a gradient stop passed to cn",
      `export const RunBanner = () => <div className={cn("bg-linear-to-b", "via-amber-300")} />;`,
      69,
    ),
    rejected(
      "a palette border in a template class",
      "export const CommentBox = ({ gap }) => <div className={`gap-${gap} border-pink-200 rounded-md`} />;",
    ),
    rejected(
      "an arbitrary hex background in upper case",
      `export const ArtefactChip = () => <span className="bg-[#0F1E2D]" />;`,
    ),
    rejected(
      "an attribute selector variant applying a hex stroke",
      `export const StepEdge = () => <svg className="[&[data-step='#fed']]:stroke-[#00AA77]" />;`,
    ),
    rejected(
      "an arbitrary rgb text colour",
      `export const AgentHint = () => <em className="text-[rgb(90,80,70)]" />;`,
    ),
    rejected(
      "an arbitrary shadow holding rgba",
      `export const TaskLift = () => <div className="shadow-[0_6px_18px_rgba(0,0,0,0.3)]" />;`,
    ),
    rejected(
      "a colour mix of a theme variable with black",
      `export const SessionShade = () => <div className="bg-[color-mix(in_oklab,var(--muted)_70%,black)]" />;`,
    ),
    rejected(
      "a hex chart colour",
      `export const reviewSeries = { rejected: { color: "#c33" } };`,
    ),
    rejected(
      "an eight-digit hex constant",
      `export const worktreeOverlay = "#1a1a1a99";`,
    ),
    rejected(
      "an hsl chart colour with numbers",
      `export const agentSeries = { idle: { color: "hsl(200 30% 45%)" } };`,
    ),
    rejected(
      "hsl wrapped around a theme variable on a chart prop",
      `export const FlowSparkline = () => <Sparkline stroke="hsl(var(--chart-3))" />;`,
    ),
    rejected(
      "an oklch constant",
      `export const artefactAccent = "oklch(0.62 0.18 145)";`,
    ),
    rejected(
      "an rgba constant",
      `export const commentVeil = "rgba(5, 10, 15, 0.5)";`,
    ),
    rejected(
      "a named colour on an icon",
      `export const AgentAlert = () => <AlertIcon color="firebrick" />;`,
    ),
    rejected(
      "a capitalised named colour on an svg fill",
      `export const SessionDot = () => <svg><rect fill="Khaki" /></svg>;`,
    ),
    rejected(
      "a named colour on a kebab-case stop colour",
      `export const FlowGradient = () => <svg><stop stop-color="orchid" /></svg>;`,
    ),
    rejected(
      "a ternary stroke with one named colour",
      `export const StepLink = ({ done }) => <svg><path stroke={done ? "var(--chart-5)" : "peru"} /></svg>;`,
      84,
    ),
    rejected(
      "a named colour in an inline style",
      `export const TaskWarning = () => <p style={{ color: "tomato" }} />;`,
    ),
    rejected(
      "a named colour as a style background",
      `export const reviewPane = { background: "honeydew" };`,
    ),
    rejected(
      "a named colour after an image url",
      `export const sessionHero = { background: "url(/backdrops/hero.png) maroon" };`,
    ),
    rejected(
      "a named colour in a logical border key",
      `export const threadRail = { borderInlineStartColor: "thistle" };`,
    ),
    rejected(
      "a capitalised named colour under a kebab key",
      `export const worktreeTile = { "background-color": "SteelBlue" };`,
    ),
    rejected(
      "a named colour at the end of a shadow",
      `export const agentCard = { boxShadow: "0 1px 6px slategray" };`,
    ),
    rejected(
      "a named colour in a template chart colour",
      'export const commentSeries = { replies: { label: "Replies", color: `wheat` } };',
    ),
    rejected(
      "a display-p3 colour constant",
      `export const artefactGlow = "color(display-p3 0.3 0.7 0.4)";`,
    ),
  ],
});
