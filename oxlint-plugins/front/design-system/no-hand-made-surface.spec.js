import { suite } from "../../kit/cases.js";
import { noHandMadeSurface as rule } from "./no-hand-made-surface.js";

const file =
  "/verdikt/apps/web/src/features/sessions/components/session-row.tsx";
const card = {
  says: /draw a card by hand[^]*Render `Card` from `~\/components\/ui\/card`/,
};
const badge = {
  says: /draw a badge by hand[^]*Render `Badge` from `~\/components\/ui\/badge`/,
};

const accepted = (title, source) => ({ title, file, source });
const rejected = (title, source, problem) => ({
  title,
  file,
  source,
  problems: [problem],
});

suite(rule, {
  accepts: [
    accepted(
      "a Card with layout classes",
      `const Session = () => <Card className="w-full">run</Card>;`,
    ),
    accepted(
      "a border and a radius with no background",
      `const Frame = () => <div className="rounded-lg border p-4" />;`,
    ),
    accepted(
      "a background and a radius with no border",
      `const Pill = () => <div className="rounded-md bg-muted p-2" />;`,
    ),
    accepted(
      "a border and a background with square corners",
      `const Banner = () => <div className="border-b bg-background" />;`,
    ),
    accepted(
      "a zero border",
      `const Flat = () => <div className="rounded-lg border-0 bg-muted" />;`,
    ),
    accepted(
      "a ring colour without a ring width",
      `const Focus = () => <div className="rounded-lg ring-ring/50 bg-muted" />;`,
    ),
    accepted(
      "corners turned off",
      `const Square = () => <div className="rounded-none border bg-muted" />;`,
    ),
    accepted(
      "a background that paints nothing",
      `const Ghost = () => <div className="rounded-lg border bg-transparent" />;`,
    ),
    accepted(
      "a background property that is not a paint",
      `const Clipped = () => <div className="rounded-lg border bg-clip-padding" />;`,
    ),
    accepted(
      "a background only on hover",
      `const Row = () => <div className="rounded-lg border hover:bg-muted" />;`,
    ),
    accepted(
      "a round avatar with no text size",
      `const Avatar = () => <span className="size-8 rounded-full bg-muted" />;`,
    ),
    accepted(
      "a text size with a rounded corner that is not full",
      `const Tag = () => <span className="rounded-md text-xs" />;`,
    ),
    accepted(
      "the card parts split across the branches of a ternary",
      `const Toggle = ({ on }) => <div className={on ? "rounded-lg border" : "bg-muted"} />;`,
    ),
    accepted(
      "an attribute that holds no classes",
      `const Wrap = () => <Slot title="rounded-lg border bg-muted" />;`,
    ),
    accepted(
      "a module constant with a border and a radius only",
      `const frameLook = "rounded-lg border";\nconst Frame = () => <div className={frameLook} />;`,
    ),
    accepted(
      "a surface string passed to a function that builds no classes",
      `const label = t("border rounded-lg bg-card");`,
    ),
    accepted(
      "a surface string passed to a non-builder inside className",
      `const Frame = () => <div className={lookup("border rounded-lg bg-card")} />;`,
    ),
    accepted(
      "a surface string compared, not applied",
      `const isCard = (look) => look === "border rounded-lg bg-card";`,
    ),
    accepted(
      "a surface string used as an object key outside a class builder",
      `const labels = { "border rounded-lg bg-card": "Card" };`,
    ),
    accepted(
      "separate class strings in a plain array",
      `const looks = ["rounded-lg border", "bg-card"];`,
    ),
    accepted(
      "separate class strings in a plain map",
      `const looks = { frame: "rounded-lg border", fill: "bg-card" };`,
    ),
    accepted(
      "a background image in brackets",
      `const Hero = () => <div className="rounded-lg border bg-[url(/hero.png)]" />;`,
    ),
    accepted(
      "a background size hint in brackets",
      `const Hero = () => <div className="rounded-lg border bg-[length:200px_100px]" />;`,
    ),
    accepted(
      "a background position in brackets",
      `const Hero = () => <div className="rounded-lg border bg-[center_top_1rem]" />;`,
    ),
    accepted(
      "a ring reset",
      `const Flat = () => <div className="rounded-lg ring-0 bg-muted" />;`,
    ),
    accepted(
      "a bracketed zero radius",
      `const Square = () => <div className="rounded-[0px] border bg-muted" />;`,
    ),
    accepted(
      "a status dot with no text style",
      `const Dot = () => <span className={cn("size-2 rounded-full", "bg-primary")} />;`,
    ),
    accepted(
      "a full radius with a text colour",
      `const Mark = () => <span className="rounded-full text-muted-foreground" />;`,
    ),
    accepted(
      "a font weight on a corner that is not full",
      `const Tag = () => <span className="rounded-md font-medium" />;`,
    ),
    accepted(
      "the card parts split across the branches of a ternary in cn",
      `const Toggle = ({ on }) => <div className={cn(on ? "rounded-lg border" : "bg-muted", "p-2")} />;`,
    ),
    accepted(
      "the card parts split across the branches of a ternary in a constant",
      `const look = (on) => (on ? "rounded-lg border" : "bg-muted");`,
    ),
    accepted(
      "a cva base and variants that never meet a background",
      `const frame = cva("rounded-lg", { variants: { tone: { plain: "border", soft: "bg-muted" } } });`,
    ),
    accepted(
      "a variants call with layout classes",
      `const Save = () => <a className={buttonVariants({ variant: "outline", className: "w-full" })} />;`,
    ),
    accepted(
      "a radius built from an interpolation",
      "const Frame = ({ size }) => <div className={`border rounded-${size} p-2`} />;",
    ),
    accepted(
      "many ternaries none of which adds a background",
      `const Frame = ({ a, b, c, d, e, f, g }) => <div className={cn("rounded-lg", a ? "p-1" : "p-2", b ? "m-1" : "m-2", c ? "w-1" : "w-2", d ? "h-1" : "h-2", e ? "gap-1" : "gap-2", f ? "border" : "border-2", g ? "flex" : "grid")} />;`,
    ),
  ],
  rejects: [
    rejected(
      "a border, a radius and a background",
      `const Session = () => <div className="rounded-xl border bg-card p-4" />;`,
      card,
    ),
    rejected(
      "a ring width instead of a border",
      `const Session = () => <section className="rounded-lg ring-1 ring-foreground/10 bg-card" />;`,
      card,
    ),
    rejected(
      "a one-side border and an opaque background with opacity",
      `const Panel = () => <div className="rounded-md border-t-2 bg-muted/50" />;`,
      card,
    ),
    rejected(
      "classes joined with cn",
      `const Panel = ({ className }) => <div className={cn("rounded-lg border", "bg-background", className)} />;`,
      card,
    ),
    rejected(
      "classes in a template literal",
      "const Panel = ({ gap }) => <div className={`rounded-lg border bg-muted ${gap}`} />;",
      card,
    ),
    rejected(
      "a card drawn in one branch of a ternary",
      `const Panel = ({ open }) => <div className={open ? "rounded-lg border bg-muted" : "hidden"} />;`,
      card,
    ),
    rejected(
      "an important modifier",
      `const Panel = () => <div className="!rounded-lg border bg-muted" />;`,
      card,
    ),
    rejected(
      "a full radius with a text size",
      `const Status = () => <span className="rounded-full px-2 text-xs">idle</span>;`,
      badge,
    ),
    rejected(
      "a full radius with a bracketed text size",
      `const Status = () => <span className="rounded-full text-[11px]">idle</span>;`,
      badge,
    ),
    rejected(
      "a surface on a class prop that is not className",
      `const Wrap = () => <Slot labelClassName="rounded-lg border bg-muted" />;`,
      card,
    ),
    {
      title:
        "a module constant used later as className, reported at the string",
      file,
      source: `const cardLook = "border rounded-lg bg-card";\nconst Session = () => <div className={cardLook} />;`,
      problems: [{ ...card, line: 1, column: 18 }],
    },
    rejected(
      "a class string returned from a function",
      `const look = () => "border rounded-lg bg-card";`,
      card,
    ),
    rejected(
      "a className passed to a function that builds no classes",
      `notify({ title: "Saved", className: "border rounded-lg bg-card" });`,
      card,
    ),
    rejected(
      "cn outside JSX with a directional border",
      `const look = cn("border-t rounded-md", "bg-card");`,
      card,
    ),
    rejected(
      "a directional radius",
      `const Panel = () => <div className="rounded-t-lg border-x bg-card" />;`,
      card,
    ),
    rejected(
      "an arbitrary radius",
      `const Panel = () => <div className="rounded-[7px] border bg-card" />;`,
      card,
    ),
    rejected(
      "an arbitrary hex background",
      `const Panel = () => <div className="rounded-lg border bg-[#123]" />;`,
      card,
    ),
    rejected(
      "an arbitrary background with a colour hint",
      `const Panel = () => <div className="rounded-lg border bg-[color:var(--x)]" />;`,
      card,
    ),
    rejected(
      "a background from a CSS variable shorthand",
      `const Panel = () => <div className="rounded-lg border bg-(--surface)" />;`,
      card,
    ),
    rejected(
      "an arbitrary border width",
      `const Panel = () => <div className="rounded-lg border-[3px] bg-card" />;`,
      card,
    ),
    rejected(
      "a full radius with a font weight",
      `const Status = () => <span className="rounded-full font-medium">idle</span>;`,
      badge,
    ),
    rejected(
      "a full radius with a line height",
      `const Status = () => <span className="rounded-full leading-none">idle</span>;`,
      badge,
    ),
    rejected(
      "a surface split between a cva base and a variant",
      `const frame = cva("border rounded-lg", { variants: { tone: { a: "bg-card" } } });`,
      card,
    ),
    rejected(
      "a surface completed by a compound variant",
      `const frame = cva("rounded-lg", { variants: { tone: { a: "border" } }, compoundVariants: [{ tone: "a", class: "bg-card" }] });`,
      card,
    ),
    rejected(
      "a surface in a tv slot",
      `const frame = tv({ slots: { root: "border rounded-lg bg-card", title: "font-medium" } });`,
      card,
    ),
    rejected(
      "a className passed to a variants call",
      `const Save = () => <a className={buttonVariants({ variant: "ghost", className: "border rounded-lg bg-card" })} />;`,
      card,
    ),
    rejected(
      "a template literal whose interpolation completes the surface",
      'const Panel = ({ on }) => <div className={`border rounded-lg ${on ? "bg-card" : "bg-muted"}`} />;',
      card,
    ),
    rejected(
      "a cn nested in a template literal, reported once",
      'const Panel = ({ on }) => <div className={`border ${cn("rounded-lg", on && "bg-card")}`} />;',
      card,
    ),
    rejected(
      "a cn holding a full surface nested in a template literal, reported once",
      'const look = `p-2 ${cn("border rounded-lg bg-card")}`;',
      card,
    ),
    rejected(
      "many ternaries, one of which completes the surface",
      `const Frame = ({ a, b, c, d, e, f, g }) => <div className={cn("rounded-lg border", a ? "p-1" : "p-2", b ? "m-1" : "m-2", c ? "w-1" : "w-2", d ? "h-1" : "h-2", e ? "gap-1" : "gap-2", f ? "flex" : "grid", g ? "bg-card" : "bg-transparent")} />;`,
      card,
    ),
    rejected(
      "a card drawn on a non design-system component",
      `const Tile = () => <Link to="/" className="rounded-lg border bg-card" />;`,
      card,
    ),
  ],
});
