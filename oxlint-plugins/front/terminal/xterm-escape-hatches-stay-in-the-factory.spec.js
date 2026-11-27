import { suite } from "../../kit/cases.js";
import { xtermEscapeHatchesStayInTheFactory as rule } from "./xterm-escape-hatches-stay-in-the-factory.js";

const factory = "apps/web/src/features/terminal/lib/xterm-factory.ts";
const view = "apps/web/src/features/terminal/hooks/use-xterm.ts";
const nested =
  "apps/web/src/features/terminal/lib/xterm/xterm-factory.helpers.ts";
const says =
  /^`(registerOscHandler|windowOptions|ignoreBracketedPasteMode)` lets what a program prints/;

suite(rule, {
  accepts: [
    {
      title: "the factory registering an OSC handler",
      file: factory,
      source: `term.parser.registerOscHandler(52, (data) => true);`,
    },
    {
      title: "the factory setting the escape-hatch options",
      file: factory,
      source: `new Terminal({ windowOptions: {}, ignoreBracketedPasteMode: false });\nterm.options.windowOptions = {};`,
    },
    {
      title: "another file setting ordinary options and other parser handlers",
      file: view,
      source: `new Terminal({ scrollback: 5000 });\nterm.parser.registerCsiHandler({ final: "m" }, () => false);\nterm.options.theme = theme;`,
    },
    {
      title: "another file reading an option without setting it",
      file: view,
      source: `const paste = term.options.ignoreBracketedPasteMode;`,
    },
    {
      title: "another file destructuring an option to read it",
      file: view,
      source: `const { ignoreBracketedPasteMode, windowOptions } = term.options;`,
    },
  ],
  rejects: [
    {
      title: "an OSC handler registered outside the factory",
      file: view,
      source: `term.parser.registerOscHandler(52, (data) => true);`,
      problems: [{ says: /^`registerOscHandler`/, line: 1, column: 1 }],
    },
    {
      title: "an OSC handler registered through a computed string key",
      file: view,
      source: `term.parser["registerOscHandler"](8, () => true);`,
      problems: [{ says }],
    },
    {
      title: "an OSC handler registered through optional chaining",
      file: view,
      source: `term?.parser?.registerOscHandler(8, () => true);`,
      problems: [{ says }],
    },
    {
      title: "an OSC handler pulled out of the parser and called bare",
      file: view,
      source: `const { registerOscHandler } = term.parser;\nregisterOscHandler(52, () => true);`,
      problems: [
        { says: /^`registerOscHandler`/, line: 1 },
        { says: /^`registerOscHandler`/, line: 2 },
      ],
    },
    {
      title: "an OSC handler kept in a variable before the call",
      file: view,
      source: `const register = term.parser.registerOscHandler;\nregister(52, () => true);`,
      problems: [{ says: /^`registerOscHandler`/, line: 1 }],
    },
    {
      title: "windowOptions passed to a terminal outside the factory",
      file: view,
      source: `new Terminal({ windowOptions: { getWinSizePixels: true } });`,
      problems: [{ says: /^`windowOptions`/ }],
    },
    {
      title: "ignoreBracketedPasteMode under a string key",
      file: view,
      source: `const options = { "ignoreBracketedPasteMode": true };`,
      problems: [{ says: /^`ignoreBracketedPasteMode`/ }],
    },
    {
      title: "ignoreBracketedPasteMode under a computed string key",
      file: view,
      source: `const options = { ["ignoreBracketedPasteMode"]: true };`,
      problems: [{ says }],
    },
    {
      title: "an escape-hatch option assigned after creation",
      file: view,
      source: `term.options.ignoreBracketedPasteMode = true;\nterm.options["windowOptions"] = {};`,
      problems: 2,
    },
    {
      title: "a file named like the factory in a subfolder",
      file: nested,
      source: `term.parser.registerOscHandler(52, () => true);`,
      problems: [{ says }],
    },
    {
      title: "the factory's name inside another folder",
      file: "apps/web/src/features/terminal/lib/vendor/xterm-factory.ts",
      source: `new Terminal({ windowOptions: {} });`,
      problems: [{ says }],
    },
  ],
});
