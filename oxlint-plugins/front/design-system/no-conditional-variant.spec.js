import { suite } from "../../kit/cases.js";
import { noConditionalVariant as rule } from "./no-conditional-variant.js";

const file =
  "/verdikt/apps/web/src/features/sessions/components/session-row.tsx";
const button = `import { Button } from "~/components/ui/button";\n`;
const badge = `import { Badge } from "~/components/ui/badge";\n`;
const dialog = `import * as Ds from "~/components/ui/dialog";\n`;

const inline = (prop, component, operator) => ({
  says: new RegExp(
    `^${escapeRegExp(`\`${prop}\` of <${component}> is picked inline with ${operator}.`)}[^]*${escapeRegExp(`${prop}={${prop}}`)}`,
  ),
});

suite(rule, {
  accepts: [
    {
      title: "a variant held in a named variable",
      file,
      source: `${button}function Save({ danger }) { const variant = danger ? "destructive" : "default"; return <Button variant={variant} />; }`,
    },
    {
      title: "a literal variant and size",
      file,
      source: `${button}const Save = () => <Button variant="outline" size="sm" />;`,
    },
    {
      title: "a variant passed through from a prop",
      file,
      source: `${button}const Save = ({ variant }) => <Button variant={variant} />;`,
    },
    {
      title: "a default supplied with ??",
      file,
      source: `${button}const Save = ({ variant }) => <Button variant={variant ?? "default"} />;`,
    },
    {
      title: "a variant looked up from a map",
      file,
      source: `${badge}const toneByStatus = { idle: "secondary", failed: "destructive" };\nconst Tag = ({ status }) => <Badge variant={toneByStatus[status]} />;`,
    },
    {
      title: "a map lookup with a default supplied with ??",
      file,
      source: `${badge}const toneByStatus = { failed: "destructive" };\nconst Tag = ({ status }) => <Badge variant={toneByStatus[status] ?? "secondary"} />;`,
    },
    {
      title: "two branches rendering two buttons",
      file,
      source: `${button}const Save = ({ danger }) => (danger ? <Button variant="destructive" /> : <Button />);`,
    },
    {
      title: "a ternary on a component the design system does not provide",
      file,
      source: `import { Chart } from "~/features/charts/components/chart";\nconst Plot = ({ dense }) => <Chart size={dense ? "sm" : "lg"} />;`,
    },
    {
      title: "a ternary on another prop of a design-system component",
      file,
      source: `${button}const Save = ({ busy }) => <Button disabled={busy ? true : false} />;`,
    },
  ],
  rejects: [
    {
      title: "a ternary variant",
      file,
      source: `${button}const Save = ({ danger }) => <Button variant={danger ? "destructive" : "default"} />;`,
      problems: [inline("variant", "Button", "a ternary")],
    },
    {
      title: "a size picked with &&",
      file,
      source: `${button}const Save = ({ compact }) => <Button size={compact && "sm"} />;`,
      problems: [inline("size", "Button", "`&&`")],
    },
    {
      title: "a variant picked with || inside parentheses",
      file,
      source: `${badge}const Tag = ({ tone }) => <Badge variant={(tone || "secondary")} />;`,
      problems: [inline("variant", "Badge", "`||`")],
    },
    {
      title: "a size on a namespaced design-system part",
      file,
      source: `${dialog}const Box = ({ wide }) => <Ds.DialogContent size={wide ? "lg" : "sm"} />;`,
      problems: [inline("size", "Ds.DialogContent", "a ternary")],
    },
    {
      title: "a ternary hidden on the right of ??",
      file,
      source: `${button}const Save = ({ variant, on }) => <Button variant={variant ?? (on ? "outline" : "ghost")} />;`,
      problems: [inline("variant", "Button", "a ternary inside `??`")],
    },
    {
      title: "a && hidden on the left of ??",
      file,
      source: `${button}const Save = ({ compact }) => <Button size={(compact && "sm") ?? "default"} />;`,
      problems: [inline("size", "Button", "`&&` inside `??`")],
    },
    {
      title: "a || hidden in a chain of ??",
      file,
      source: `${button}const Save = ({ a, b, c }) => <Button variant={a ?? (b || c) ?? "default"} />;`,
      problems: [inline("variant", "Button", "`||` inside `??`")],
    },
    {
      title: "a ternary cast to the variant type",
      file,
      source: `${button}const Save = ({ danger }) => <Button variant={(danger ? "destructive" : "default") as const} />;`,
      problems: [inline("variant", "Button", "a ternary")],
    },
  ],
});

function escapeRegExp(text) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
