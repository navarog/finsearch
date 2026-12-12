// The site used Google Analytics until 12 December 2026, behind a question
// on the page. Both are gone. This test holds the repository and the built
// files to it:
//
// - no file names a host of Google Analytics or of its tag, the tag's own
//   words (`gtag`, `dataLayer`, `ga-disable`) or one of the three sites'
//   measurement ids. Two files may name the hosts, and no other under
//   e2e/, test/ or scripts/: e2e/fixtures.mjs, for the one check that fails
//   a browser test which asks such a host, and this test;
// - the built files name none of them either;
// - nothing of the question is left in the source: its folder, its box,
//   its button in the footer, its five texts in the code or in a
//   language's file; and no text of the interface says "Accept" or
//   "Decline".
//
// The words are searched as words: `gtag` is not found in "tostringtag".
// Two lines of public/index.html are the template's own and stay as they
// were: a comment with a link to developers.google.com about the web app
// manifest, and the comment "You can add webfonts, meta tags, or analytics
// to this file." Neither names a host of Google Analytics, so the search
// does not find them; the last test holds that they are still there, and
// that the built page, which keeps no comment, has neither.
//
// What is removed from a visitor's browser is src/leftovers/leftovers.mjs,
// which names cookies and no host. The same file in wyrmsearch, finsearch
// and expeditions (test/count-pins.test.mjs pins it). Run with
// `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), "utf8");

// The hosts of Google Analytics and of its tag, also as a pattern writes
// them, with a backslash before each dot.
const HOSTS = /google-analytics\\?\.com|googletagmanager\\?\.com|analytics\\?\.google\\?\.com/i;
// The tag's own words in a page, and the three sites' measurement ids.
const WORDS = /\bgtag\b|\bdataLayer\b|ga-disable/;
const IDS = /G-5EJT56YFB4|G-5ZQCX6650Q|G-61D8ZC6NQQ/;
const ALL = [
  ["a host of Google Analytics", HOSTS],
  ["a word of Google's tag", WORDS],
  ["a measurement id", IDS],
];

// The two files that may name the hosts.
const THIS = "test/no-analytics.test.mjs";
const THE_CHECK = "e2e/fixtures.mjs";

// Every file of the repository: what git has, and what is new and not ignored.
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 })
  .toString()
  .split("\0")
  .filter((path) => path && existsSync(join(ROOT, path)));
// A file with words in it: one without a zero byte in its first part.
const isText = (path) => !readFileSync(path).subarray(0, 8000).includes(0);

/** What `text` names of Google Analytics. */
const namedBy = (text) => ALL.filter(([, pattern]) => pattern.test(text)).map(([what]) => what);
/** What `paths` name of Google Analytics, as "file: what". */
const namedIn = (paths, root = ROOT) =>
  paths.filter((path) => isText(join(root, path))).flatMap((path) => namedBy(readFileSync(join(root, path), "utf8")).map((what) => `${path}: ${what}`));

test("the search finds a host, a word of the tag and an id where there is one, and none in a word that only holds the letters", () => {
  const [host, word, id] = ALL.map(([what]) => what);
  for (const name of ["google-analytics", "googletagmanager"]) {
    assert.deepEqual(namedBy(`fetch("https://www.${name}.com/")`), [host]);
    // As a pattern in a test would write it.
    assert.deepEqual(namedBy(`/${name}\\.com/`), [host]);
  }
  assert.deepEqual(namedBy("https://ANALYTICS.google.com/"), [host]);
  for (const text of ["window.gtag(", "gtag/js?id=", "window.dataLayer = []", 'window["ga-disable-"]']) assert.deepEqual(namedBy(text), [word]);
  assert.deepEqual(namedBy(`measurementId="${["G", "5EJT56YFB4"].join("-")}"`), [id]);
  for (const text of ["es-set-tostringtag", "ryggtagg", "developers.google.com", "or analytics to this file", "_ga_OWNID12345", "_gat_UA_1"]) assert.deepEqual(namedBy(text), []);
});

test("no file of the repository names a host of Google Analytics, a word of its tag or a measurement id", () => {
  assert.ok(files.length > 100, "the files of the repository");
  assert.deepEqual(namedIn(files.filter((path) => path !== THIS && path !== THE_CHECK)), []);
});

test("the browser tests name the hosts in one place, for the one check, and nothing else of the tag", () => {
  const lines = read(THE_CHECK).split("\n");
  assert.equal(lines.filter((line) => HOSTS.test(line)).length, 1, `${THE_CHECK} names the hosts in one line`);
  assert.deepEqual(namedIn([THE_CHECK]), [`${THE_CHECK}: a host of Google Analytics`]);
  // The check fails the test that asked, with a message of its own.
  assert.match(read(THE_CHECK), /expect\(toGoogle, "requests to a host of Google Analytics, which the site no longer uses"\)\.toEqual\(\[\]\);/);
  assert.match(read(THE_CHECK), /await use\(context\);\n\s*\/\/[^\n]*\n\s*expectNothingAskedOfGoogleAnalytics\(context\);/);
  // This test names them all, and is the only other file under e2e/,
  // test/ and scripts/ that does: the test above leaves out these two alone.
  assert.equal(namedIn([THIS]).length, 3);
});

// Every file under `dir`, as paths from it.
const under = (dir, from = dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? under(join(dir, entry.name), from) : [join(dir, entry.name).slice(from.length + 1)]));

test("the built files name none of them", { skip: !existsSync(join(ROOT, "build/index.html")) && "no build/ yet" }, () => {
  const build = join(ROOT, "build");
  const built = under(build);
  assert.ok(built.some((path) => /^static\/js\/main\.[0-9a-f]+\.js$/.test(path)), "the build has its main script");
  assert.deepEqual(namedIn(built, build), []);
});

test("nothing of the question is left in the source", () => {
  assert.equal(existsSync(join(ROOT, "src/consent")), false, "src/consent/");
  const left = /ConsentBanner|openAnalyticsChoice|consent-banner|consent-choice|consent-heading|setPageAddress|startIfGranted|oldNameInAddress/;
  const source = files.filter((path) => /^(src|public)\//.test(path) && isText(join(ROOT, path)));
  assert.deepEqual(source.filter((path) => left.test(read(path))), []);
  // The name the answer was kept under stands in one file: the one that removes it.
  assert.deepEqual(source.filter((path) => /analytics-choice/.test(read(path))), ["src/leftovers/leftovers.mjs"]);
});

// The question's five texts, as the code handed them to the lookup.
const QUESTION = ["May Google Analytics count your visit?", "May we count your visit?", "Accept", "Decline", "Analytics choice"];

test("the question's five texts are no texts of the interface, and no other text says Accept or Decline", () => {
  const { texts } = interfaceTexts();
  assert.ok(texts.length > 50, "the texts of the interface");
  const said = texts.flatMap((entry) => [entry.text, entry.one].filter(Boolean));
  assert.deepEqual(said.filter((text) => QUESTION.includes(text)), []);
  assert.deepEqual(said.filter((text) => /\b(accept|decline|consent)/i.test(text)), []);
  assert.deepEqual(said.filter((text) => /Google Analytics|analytics/i.test(text)), []);
});

test("no language's file has one of the question's five texts", () => {
  const folder = join(ROOT, "public/i18n");
  const languages = existsSync(folder) ? readdirSync(folder).filter((name) => /\.js$/.test(name) && !/\.rulings\.js$/.test(name) && name !== "languages.js") : [];
  for (const name of languages) {
    const file = JSON.parse(readFileSync(join(folder, name), "utf8").replace(/^export default /, "").replace(/;\n$/, ""));
    assert.ok(Object.keys(file.texts).length > 50, `${name}: its texts`);
    assert.deepEqual(Object.keys(file.texts).filter((text) => QUESTION.includes(text)), [], name);
  }
});

test("the template's two comment lines of the page are still there, and the built page has neither", () => {
  const page = read("public/index.html");
  const manifest = /See https:\/\/developers\.google\.com\/web\/fundamentals\/web-app-manifest\//g;
  const template = /You can add webfonts, meta tags, or analytics to this file\./g;
  assert.equal(page.match(manifest)?.length, 1);
  assert.equal(page.match(template)?.length, 1);
  // The only lines of the page that say "google" or "analytics" at all.
  assert.equal(page.split("\n").filter((line) => /google|analytics/i.test(line)).length, 2);
  if (!existsSync(join(ROOT, "build/index.html"))) return;
  const built = read("build/index.html");
  assert.doesNotMatch(built, /google|analytics/i);
  assert.ok(statSync(join(ROOT, "build/index.html")).size > 500);
});
