import { suite } from "../../kit/cases.js";
import { noInertMotionReduce as rule } from "./no-inert-motion-reduce.js";

const file = "/verdikt/apps/web/src/components/run-spinner.tsx";
const inert = (token) => ({
  says: new RegExp(
    `\`${token.replace(/[[\]()]/g, "\\$&")}\` does nothing[^]*\`${token.replace(/[[\]()]/g, "\\$&")}!\``,
  ),
});

const accepted = (title, source) => ({ title, file, source });
const rejected = (title, source, problems) => ({
  title,
  file,
  source,
  problems,
});

suite(rule, {
  accepts: [
    accepted(
      "an animation with no reduced-motion counterpart",
      `const Spinner = () => <svg className="animate-spin" />;`,
    ),
    accepted(
      "an important reduced-motion animation, suffix form",
      `const Spinner = () => <svg className="animate-spin motion-reduce:animate-pulse!" />;`,
    ),
    accepted(
      "an important reduced-motion animation, prefix form",
      `const Spinner = () => <svg className="animate-spin motion-reduce:!animate-pulse" />;`,
    ),
    accepted(
      "a reduced-motion animation turned off",
      `const Spinner = () => <svg className="animate-spin motion-reduce:animate-none" />;`,
    ),
    accepted(
      "a reduced-motion transition turned off",
      `const Row = () => <tr className="transition-colors motion-reduce:transition-none" />;`,
    ),
    accepted(
      "a reduced-motion utility that is not motion",
      `const Card = () => <div className="motion-reduce:opacity-100" />;`,
    ),
    accepted(
      "a motion-safe animation",
      `const Card = () => <div className="motion-safe:animate-bounce" />;`,
    ),
    accepted(
      "an arbitrary variant that only mentions the word",
      `const Card = () => <div className="[&_.motion-reduce]:animate-spin" />;`,
    ),
  ],
  rejects: [
    rejected(
      "a reduced-motion animation the reset freezes",
      `const Spinner = () => <svg className="animate-spin motion-reduce:animate-pulse" />;`,
      [inert("motion-reduce:animate-pulse")],
    ),
    rejected(
      "a reduced-motion transition behind another variant",
      `const Row = () => <tr className="hover:motion-reduce:transition-opacity" />;`,
      [inert("hover:motion-reduce:transition-opacity")],
    ),
    rejected(
      "a reduced-motion duration in a cn call",
      `const Panel = ({ open }) => <div className={cn("p-2", open && "motion-reduce:duration-300")} />;`,
      [inert("motion-reduce:duration-300")],
    ),
    rejected(
      "a reduced-motion arbitrary animation in a template",
      "const Dot = ({ size }) => <i className={`${size} motion-reduce:animate-[blink_1s_infinite]`} />;",
      [inert("motion-reduce:animate-[blink_1s_infinite]")],
    ),
  ],
});
