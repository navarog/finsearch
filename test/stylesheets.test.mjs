// Every stylesheet under src/ through the minimizer the production build
// uses. A rule that minimizer cannot read it leaves as it stands and says so
// in a warning, and the build then ends "Compiled with warnings" where it
// said "Compiled successfully": in every build and every deploy log from
// then on, with a later warning unseen among them. The workflow's build does
// not fail on a warning (its script sets CI=false), so nothing else says so.
//
// Seen once: a decimal number in the card's own unit inside calc(),
// calc(5.8cqw * var(--name-letter, 1)); a whole number there (6cqw) is
// read. The same size under a name of its own passes: --name-full-letter:
// 5.8cqw, then calc(var(--name-full-letter) * var(--name-letter, 1))
// (src/card/Card.scss).
//
// The minimizer is asked outside a build: the one react-scripts builds with,
// found the way react-scripts finds it and called the way its plugin calls
// it, over each stylesheet as Sass writes it. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// The browser list's note about its own age is no warning of a stylesheet.
process.env.BROWSERSLIST_IGNORE_OLD_DATA = "1";

const fromHere = createRequire(import.meta.url);
const fromScripts = createRequire(fromHere.resolve("react-scripts/package.json"));
const fromMinimizer = createRequire(fromScripts.resolve("css-minimizer-webpack-plugin/package.json"));
const cssnano = fromMinimizer("cssnano");
const postcss = fromMinimizer("postcss");
const sass = fromHere("sass");

const src = fileURLToPath(new URL("../src", import.meta.url));
const sheets = readdirSync(src, { recursive: true })
  .filter((name) => /\.s?css$/.test(name))
  .map((name) => name.split("\\").join("/"))
  .sort();

/** What the build's minimizer says of `css`: its warnings, as text. */
const said = async (css, from) => (await postcss([cssnano({ preset: "default" })]).process(css, { from })).warnings().map(String);

test("the minimizer says so when it cannot read a rule", async () => {
  // The control: a minimizer that kept its warnings to itself would pass every stylesheet.
  assert.notDeepEqual(await said(".title { width: calc(1px + ); }", "control.css"), [], "the minimizer has nothing to say about calc(1px + )");
});

test("the stylesheets under src/ are found", () => {
  assert.ok(sheets.includes("card/Card.scss") && sheets.some((name) => name.endsWith(".css")), `found: ${sheets.join(", ")}`);
});

// A test for each stylesheet, so that a run names every one the build would warn about.
for (const sheet of sheets) {
  test(`src/${sheet}: the build's minimizer reads every rule`, async () => {
    const path = join(src, sheet);
    const css = sheet.endsWith(".scss") ? sass.compile(path, { logger: sass.Logger.silent }).css : readFileSync(path, "utf8");
    assert.deepEqual(await said(css, path), [], `the production build ends "Compiled with warnings" for src/${sheet}`);
  });
}
