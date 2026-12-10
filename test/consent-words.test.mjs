// What a visitor is told is counted, and where. The question on the page is
// one line and two buttons; the footer says in one short line that visits are
// counted without cookies, and links the README's part "What is counted",
// which says the rest: the sentences the question and the footer held until
// the question became one line. This test holds that part's sentences whole,
// the question's line, and the link between them, and that the guide, the
// README, the page's own comment and the tests' settings do not still say
// that the question or the page tells what is counted. The same file in all
// three React repos.
//
// The sentence about Google Analytics has to hold for what Google's tag sends
// by itself, not for what the site's code hands to it. It describes the tag
// with "Enhanced measurement" switched off in the Analytics property, as
// Google served it on 4 Dec 2026 (the copy read was fetched at 09:34 UTC). If
// a module is switched on again, the sentence must be measured and written
// again. On a local build, with every outside request stopped, that tag asked
// to send:
//   page_view        on each page load
//   user_engagement  when the page is left, with the time spent on it
// each with the address this site gives the tag, which is the address
// without the search and the filters (setPageAddress in
// src/consent/consent.js), and nothing for scrolling, for a click on a link,
// or for a search typed or a filter switched. Until that morning the modules
// were on, and the tag also sent scroll and click (on a link to another
// host); the sentence then named scrolling and clicks.
//
// An earlier sentence ended "Nothing else is collected". Do not bring that
// back: with the modules off, too, every hit carries more than the sentence
// lists (a visitor id from a cookie, the language, the screen size, the
// browser and the system, where the visitor came from).
//
// Decline. On a first visit nothing is asked of Google at all
// (e2e/consent.spec.mjs). The question is also shown from the footer's
// "Analytics choice", after an earlier yes, and there the same tag did one
// thing more: it holds the page view of a page loaded later in a visit for
// about five seconds before sending it, and a page view already held still
// left after the Decline, or when the page was left. Nothing done after the
// Decline was in any request. So the sentence says "After you decline,
// nothing you do is sent", and not "If you decline, nothing is sent".
//
// The count without cookies (src/count/count.mjs) runs for every visitor of
// the published site. The part has its two sentences, the one that names the
// page view and the one for a site whose second count address is empty;
// test/count.test.mjs and e2e/count.spec.mjs hold what the count sends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// ---- The README's part

const HEADING = "What is counted";
const readme = read("README.md");
const parts = readme.split(/^## /m).filter((part) => part.startsWith(`${HEADING}\n`));
const part = parts[0] ?? "";
// The sentences a visitor is told stand in the part as quotes, each whole:
// the lines that begin with ">", put together as GitHub shows them.
const QUOTED = part
  .split(/\n{2,}/)
  .filter((block) => block.split("\n").every((line) => line.startsWith("> ")))
  .map((block) => block.replace(/^> /gm, "").replace(/\s+/g, " ").trim());

// The sentence that was read against the tag, whole.
const CHECKED =
  "If you accept, Google Analytics counts visits and page views, with each page's address and the time you spend on it. " +
  "After you decline, nothing you do is sent to Google Analytics. " +
  "The site works the same either way.";

// The two sentences that were read against what the count sends, whole: the
// first where page views are counted as well, the second where visits are.
const COUNT_CHECKED = [
  "Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. " +
    "That count stores nothing in your browser.",
  "Every visit is counted without cookies by GoatCounter, with the site you came from and your country. " +
    "That count stores nothing in your browser.",
];

const SAID = QUOTED.find((sentence) => /Google Analytics/.test(sentence)) ?? "";
const COUNT_SAID = QUOTED.filter((sentence) => /GoatCounter/.test(sentence));

test(`the README has one part "${HEADING}", under a heading of the second level`, () => {
  assert.equal(parts.length, 1, `expected one "## ${HEADING}" in README.md`);
  // Nothing after the words: the footer's link names the heading by them.
  assert.match(readme, new RegExp(`^## ${HEADING}$`, "m"));
});

test("the part quotes three sentences: the count's two, then the one about Google Analytics", () => {
  assert.deepEqual(QUOTED, [...COUNT_CHECKED, CHECKED]);
});

test("the count's sentences are the two that were checked, and no other", () => {
  assert.deepEqual(COUNT_SAID, COUNT_CHECKED);
});

test("the part does not promise that nothing else is collected", () => {
  for (const said of QUOTED) assert.doesNotMatch(said, /nothing (else|more)\b|\bonly\b|no other/i);
});

test("the part names what Google's tag sends after Accept", () => {
  const said = SAID;
  assert.match(said, /^If you accept, Google Analytics counts visits and page views\b/);
  assert.match(said, /each page's address and the time you spend on it\b/);
});

test("the part names nothing the tag was not seen to send", () => {
  // With Enhanced measurement off the tag sent nothing for scrolling or for
  // a click, and on this site it is given the address without the search.
  assert.doesNotMatch(SAID, /scroll|click|search/i);
});

test("the part promises for Decline what holds after a later Decline too", () => {
  const said = SAID;
  assert.match(said, /After you decline, nothing you do is sent to Google Analytics\./);
  // Not true from the footer: a hit the tag already holds still leaves.
  for (const any of QUOTED) assert.doesNotMatch(any, /nothing (is|will be|gets) sent/i);
});

test("the part says the sentence that was checked, and no other", () => {
  // The tests above know some wordings of a promise; a new one in other words
  // would pass them. Any change of the sentence stops here, so that it is read
  // against what the tag sends before this constant follows it.
  assert.equal(SAID, CHECKED);
});

test("the part says under which setting the sentence about Google Analytics was measured", () => {
  const plain = part.replace(/\s+/g, " ");
  assert.match(plain, /"Enhanced measurement" switched off/);
  assert.match(plain, /4 Dec(ember)? 2026/);
});

// ---- The question on the page

const banner = read("src/consent/ConsentBanner.jsx");
// Every text the question hands to the lookup, in the order of the file.
const textsOf = (source) => [...source.matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1]));
const LINE = "May Google Analytics count your visit?";
const LINE_WITHOUT_A_COUNT = "May we count your visit?";

test("the question is one line, which asks about Google Analytics by name where visits are counted without it, and as before where they are not", () => {
  assert.match(banner, /<h2 id="consent-heading">\{counted \? t\("May Google Analytics count your visit\?"\) : t\("May we count your visit\?"\)\}<\/h2>/);
  assert.match(banner, /const counted = counting\(\)\.visits;/);
});

test("the question has its line and its two answers, and no other words: no paragraph, no list, no link", () => {
  assert.deepEqual(textsOf(banner), [LINE, LINE_WITHOUT_A_COUNT, "Accept", "Decline"]);
  assert.doesNotMatch(banner, /<(p|ul|ol|li|a)\b/);
  assert.equal(banner.split("<button").length - 1, 2, "two buttons");
});

test("the question does not name the counter", () => {
  for (const text of textsOf(banner)) assert.doesNotMatch(text, /goatcounter|cookie/i);
  assert.doesNotMatch(banner, /countLine/);
});

// ---- The footer's line and its link

const footer = read("src/footer/Footer.jsx");
const COUNTED = "Visits are counted with GoatCounter, no cookies.";

test("the footer's line about the count is the one short sentence, and the count's file has no other", () => {
  assert.deepEqual(textsOf(read("src/count/count.mjs")), [COUNTED]);
  assert.match(footer, /const counted = countLine\(t\);/);
});

test("the footer links the part beside that line, by the heading's own words", () => {
  // Drawn only where a count is sent, after the line, in the same paragraph.
  assert.match(footer, /\{counted && \(\s*<p className="site-count">\s*\{counted\} <a href=\{`\$\{site\.source\}#what-is-counted`\}>\{t\("What is counted"\)\}<\/a>\s*<\/p>\s*\)\}/);
  // The address GitHub gives a heading: its words in small letters, with a hyphen for each space.
  assert.equal(`#${HEADING.toLowerCase().replaceAll(" ", "-")}`, "#what-is-counted");
});

// ---- What the other files say of it

// Until the question became one line it said what is counted without
// cookies, and the page named the page view where page views are counted.
// Neither holds now: the footer says that visits are counted, the same with
// page views and without, and the README's part says the rest. A sentence
// that still has it the old way tells whoever turns the switch in
// public/index.html that visitors are told more than they are. These are the
// sentences that said so, in the three repos.
const OLD_WAY = /the question says so|the page says so|names the page view by itself|no longer names a page view|says the sentence for visits alone/;
// A file's words in one row, without the marks that begin a comment's rows.
const plain = (path) =>
  read(path)
    .replace(/^[ \t]*(\/\/|\*)[ \t]?/gm, "")
    .replace(/\s+/g, " ");

for (const path of ["CLAUDE.md", "README.md", "public/index.html", "playwright.config.mjs"]) {
  test(`${path} does not say that the question or the page tells what is counted`, () => {
    assert.doesNotMatch(plain(path), OLD_WAY);
  });
}

test("the comment over the two count lines of the page names the README's part, where the page view is named", () => {
  const page = read("public/index.html");
  // The comment that stands right over the first count line.
  const over = page.slice(0, page.indexOf('<meta name="count-visits"'));
  const comment = over.slice(over.lastIndexOf("<!--")).replace(/\s+/g, " ");
  assert.match(comment, /count-views/);
  assert.match(comment, new RegExp(`README[^.]*"${HEADING}"`));
});
