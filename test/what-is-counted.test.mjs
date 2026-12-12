// What a visitor is told is counted, and what is kept in their browser. The
// footer says in one short line that visits are counted without cookies, and
// links the README's part "What is counted", which says the rest: the
// count's two sentences, that the site no longer uses Google Analytics, and
// the one thing a visit can leave in the browser. This test holds that part's
// sentences whole, each against what it speaks of, and the link that leads
// there, and that the guide, the README, the page's own comment and the
// tests' settings do not say it another way. The same file in all three React
// repos.
//
// The count without cookies (src/count/count.mjs) runs for every visitor of
// the published site. The part has its two sentences, the one that names the
// page view and the one for a site whose second count address is empty;
// test/count.test.mjs and e2e/count.spec.mjs hold what the count sends.
//
// Until 12 December 2026 the part had a third sentence, about Google
// Analytics, and the page asked a question. Both are gone. The part now says
// so, and that what an earlier visit left is removed at the next one
// (src/leftovers/leftovers.mjs; test/leftovers.test.mjs and
// e2e/leftovers.spec.mjs hold that it is, and test/no-analytics.test.mjs
// that the site has no tag). When the lines that remove it go, on the day
// CLAUDE.md names, that sentence goes with them: a test below ties the two.
//
// What is kept in the browser is one list, e2e/kept.mjs, which
// e2e/kept-in-browser.spec.mjs compares with a browser after each walk
// through the site. The part's last paragraph is held to that list: a new
// entry there, or a change of one, fails here until the paragraph says it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { KEPT, inBrowser } from "../e2e/kept.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;

// ---- The README's part

const HEADING = "What is counted";
const readme = read("README.md");
const parts = readme.split(/^## /m).filter((part) => part.startsWith(`${HEADING}\n`));
const part = parts[0] ?? "";
const blocks = part.split(/\n{2,}/);
// The sentences of the count stand in the part as quotes, each whole: the
// lines that begin with ">", put together as GitHub shows them.
const QUOTED = blocks.filter((block) => block.split("\n").every((line) => line.startsWith("> "))).map((block) => block.replace(/^> /gm, "").replace(/\s+/g, " ").trim());
// A paragraph of the part by the words in heavy type it begins with, in one
// row and without the marks of the heavy type.
const paragraph = (opening) =>
  blocks
    .filter((block) => block.startsWith(`**${opening}`))
    .map((block) => block.replaceAll("**", "").replace(/\s+/g, " ").trim());

// The two sentences that were read against what the count sends, whole: the
// first where page views are counted as well, the second where visits are.
const COUNT_CHECKED = [
  "Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. " +
    "That count stores nothing in your browser.",
  "Every visit is counted without cookies by GoatCounter, with the site you came from and your country. " +
    "That count stores nothing in your browser.",
];

// The paragraph about Google Analytics, whole.
const GONE_CHECKED =
  "The site no longer uses Google Analytics. " +
  "It was taken out with the change of 12 December 2026, and with it the question the page used to ask. " +
  "A browser that still holds cookies of Google Analytics from an earlier visit, or the answer to that question, has them removed at its next visit to the site.";

// The paragraph about what is kept, whole, as it reads for this site.
const KEPT_CHECKED =
  "What is kept in your browser is one thing, and only once you pick a language: " +
  `the language you picked, under the name \`${SITE}.language\` in the browser's local storage. ` +
  "It stays until you pick another or clear the site's data in the browser, and the site sends it to no one else. " +
  "Nothing else is kept: no cookie, and nothing in any other storage of the browser.";

test(`the README has one part "${HEADING}", under a heading of the second level`, () => {
  assert.equal(parts.length, 1, `expected one "## ${HEADING}" in README.md`);
  // Nothing after the words: the footer's link names the heading by them.
  assert.match(readme, new RegExp(`^## ${HEADING}$`, "m"));
});

test("the part says that one thing counts visits, and quotes two sentences: the count's", () => {
  assert.match(part.replace(/\s+/g, " "), /One thing counts visits;/);
  assert.deepEqual(QUOTED, COUNT_CHECKED);
});

test("the count's sentences are the two that were checked, and say what the footer's line says", () => {
  assert.deepEqual(QUOTED.filter((sentence) => /GoatCounter/.test(sentence)), COUNT_CHECKED);
  // The footer: "Visits are counted with GoatCounter, no cookies."
  for (const said of COUNT_CHECKED) assert.match(said, /^Every visit is counted without cookies by GoatCounter\b/);
});

test("the part does not promise that nothing else is collected", () => {
  for (const said of QUOTED) assert.doesNotMatch(said, /nothing (else|more)\b|\bonly\b|no other/i);
});

test("the part says that the site no longer uses Google Analytics, since which day, in the paragraph that was checked", () => {
  assert.deepEqual(paragraph("The site no longer uses Google Analytics."), [GONE_CHECKED]);
  assert.match(GONE_CHECKED, /12 December 2026/);
});

test("the part says that what an earlier visit left is removed for as long as the app removes it", () => {
  const said = /has them removed at its next visit/.test(part.replace(/\s+/g, " "));
  const done = existsSync(new URL("../src/leftovers/leftovers.mjs", import.meta.url)) && /^removeLeftovers\("/m.test(read("src/App.js"));
  assert.equal(said, done, "the sentence and the lines that remove the leftovers come and go together");
});

test("the part no longer speaks of a question, of its answers or of the footer's button", () => {
  const plain = part.replace(/\s+/g, " ");
  assert.doesNotMatch(plain, /Accept|Decline|Analytics choice|May (we|Google Analytics) count|180 days|Enhanced measurement/);
  assert.equal(plain.split("Google Analytics").length - 1, 2, "Google Analytics is named in the one paragraph, twice");
});

// ---- What is kept in the browser, against the one list

const keptSaid = paragraph("What is kept in your browser");

test("the part says what is kept in the browser, in the paragraph that was checked", () => {
  assert.deepEqual(keptSaid, [KEPT_CHECKED]);
});

test("the paragraph names every entry of the list of what is kept, and nothing the list does not have", () => {
  const said = keptSaid[0] ?? "";
  const STORES = { localStorage: "the browser's local storage" };
  assert.equal(KEPT.length, 1, "the paragraph says: one thing");
  assert.match(said, /^What is kept in your browser is one thing\b/);
  for (const entry of KEPT) {
    assert.ok(said.includes(`under the name \`${entry.name}\` in ${STORES[entry.where]}`), `${entry.name} in ${entry.where}`);
  }
  // Every name the paragraph spells out is one of the list's.
  assert.deepEqual([...said.matchAll(/`([^`]+)`/g)].map((match) => match[1]), KEPT.map((entry) => entry.name));
});

test("the paragraph says of the entry what the list says: what it holds, since when, how to be rid of it, and to whom the site sends it", () => {
  const said = keptSaid[0] ?? "";
  const [entry] = KEPT;
  assert.equal(entry.name, `${SITE}.language`);
  assert.equal(entry.holds, "the code of the language the visitor picked");
  assert.match(said, /the language you picked\b/);
  assert.match(entry.when, /^the visitor picks a language\b/);
  assert.match(said, /only once you pick a language\b/);
  assert.equal(entry.until, "the visitor clears the site's data in the browser");
  assert.match(said, /until you pick another or clear the site's data in the browser\b/);
  assert.equal(entry.sentTo, "no one else");
  assert.match(said, /, and the site sends it to no one else\./);
});

test("the paragraph says that nothing else is kept, which is what the list gives the browser tests to compare with", () => {
  const said = keptSaid[0] ?? "";
  assert.match(said, /Nothing else is kept: no cookie, and nothing in any other storage of the browser\.$/);
  assert.deepEqual(inBrowser(), { cookies: [], documentCookie: "", localStorage: [], sessionStorage: [], indexedDB: [], caches: [], workers: 0 });
  assert.deepEqual(inBrowser({ picked: true }), { cookies: [], documentCookie: "", localStorage: KEPT.map((entry) => entry.name), sessionStorage: [], indexedDB: [], caches: [], workers: 0 });
});

// ---- The footer's line and its link

const footer = read("src/footer/Footer.jsx");
// Every text a file hands to the lookup, in the order of the file.
const textsOf = (source) => [...source.matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1]));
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

test("the footer has no button and no text of the question: its last line is two links", () => {
  assert.doesNotMatch(footer, /<button|onAnalyticsChoice|Analytics choice/);
});

// ---- What the other files say of it

// Two ways the documents have said it before, and neither holds now.
//
// Until 10 Dec 2026 the question said what is counted without cookies, and
// the page named the page view where page views are counted. Since then the
// footer says that visits are counted, the same with page views and without,
// and the README's part says the rest. A sentence that still has it the old
// way tells whoever turns the switch in public/index.html that visitors are
// told more than they are.
const OLD_WAY = /the question says so|the page says so|names the page view by itself|no longer names a page view|says the sentence for visits alone/;
// Until 12 Dec 2026 the page asked a question, Google Analytics counted
// after a yes, and a language was kept only after an answer. A sentence that
// still says so in the present tells whoever reads it of a tag and a rule
// that are not there.
const ASKS_STILL =
  /the question asks|asks about Google Analytics|[Bb]efore an answer (and|nothing)|after "(Accept|Decline)"|until the question has an answer|once the question about analytics has an answer|Two (things count|counts)|"Analytics choice" (link|button|in the footer asks)|analytics are blocked|block Google Analytics/;
// What the documents must not say, because no test can hold it.
const TOO_MUCH = /\bwe never\b|\bno tracking\b|\bnever tracks?\b|\bdoes not track\b|\btracks? no one\b/i;
// A file's words in one row, without the marks that begin a comment's rows.
const plain = (path) =>
  read(path)
    .replace(/^[ \t]*(\/\/|\*)[ \t]?/gm, "")
    .replace(/\s+/g, " ");

for (const path of ["CLAUDE.md", "README.md", "public/index.html", "playwright.config.mjs"]) {
  test(`${path} does not say that the question or the page tells what is counted, or that the page still asks`, () => {
    assert.doesNotMatch(plain(path), OLD_WAY);
    assert.doesNotMatch(plain(path), ASKS_STILL);
  });
}

for (const path of ["CLAUDE.md", "README.md"]) {
  test(`${path} promises nothing that no test holds`, () => {
    assert.doesNotMatch(plain(path), TOO_MUCH);
  });
}

test("the patterns above find the sentences they are for", () => {
  assert.match("Where a count is sent the question says so.", OLD_WAY);
  assert.match('Before an answer and after "Decline" nothing is asked of Google.', ASKS_STILL);
  assert.match("Two things count visits, and they are kept apart.", ASKS_STILL);
  assert.match("We never follow anyone, and there is no tracking.", TOO_MUCH);
});

test("the guide names the day after which the lines that remove the leftovers may go, where their own comment says it does", () => {
  assert.match(plain("src/leftovers/leftovers.mjs"), /CLAUDE\.md names the day\./);
  assert.match(plain("CLAUDE.md"), /may go (on|after) 12 December 2028\b/);
});

// The README sends whoever wants the day to a part of the guide, by the
// part's name. The day stands under one heading of the guide and under no
// other, so a name that leads to another part leads to no day.
test("the README names the part of the guide under whose heading that day stands", () => {
  const named = /`CLAUDE\.md`, "([^"]+)", names the day after which those lines may go\./.exec(plain("README.md"));
  assert.ok(named, "the README's sentence about the day, with the part's name in quotation marks");
  // The guide's parts: a heading of any level and the lines down to the next heading.
  const guide = read("CLAUDE.md").replace(/\r\n/g, "\n");
  const parts = guide.split(/^(?=#{1,6} )/m).map((part) => ({ heading: part.split("\n")[0].replace(/^#+ /, ""), text: part.replace(/\s+/g, " ") }));
  const withTheDay = parts.filter((part) => /may go (on|after) 12 December 2028\b/.test(part.text)).map((part) => part.heading);
  assert.equal(withTheDay.length, 1, "the day stands under one heading of the guide");
  assert.equal(named[1], withTheDay[0]);
});

// Where a picked language goes. The footer's sentence about it
// (src/footer/Footer.jsx) says "the site sends it to no one else";
// e2e/footer.spec.mjs holds that in a browser, and the README's part
// "Languages" says the two things the sentence does not speak of: the page
// asks the site's own host for the files of the language it shows, and the
// form for a better translation is opened with the language in its address,
// at the visitor's own press. The paragraph about what is kept says the
// footer's words. "It is sent to no one" would promise more than the footer
// does, and more than a test holds.
test("of where a picked language goes the paragraph says the footer's words, and neither document says more", () => {
  const said = keptSaid[0] ?? "";
  const words = `and the site sends it to ${KEPT[0].sentTo}.`;
  assert.ok(plain("src/footer/Footer.jsx").includes(words), "the footer's sentence has the words");
  assert.ok(said.includes(words), "the paragraph has the footer's words");
  for (const path of ["README.md", "CLAUDE.md"]) assert.doesNotMatch(plain(path), /\b(sent|sends it) to no one(?! else)/);
  // (One site's README says "the file", the two others' "the files".)
  assert.match(plain("README.md"), /Two things the sentence does not speak of: the page asks the site's own host for the files? of the language it shows\b/);
});

test("the comment over the two count lines of the page names the README's part, where the page view is named", () => {
  const page = read("public/index.html");
  // The comment that stands right over the first count line.
  const over = page.slice(0, page.indexOf('<meta name="count-visits"'));
  const comment = over.slice(over.lastIndexOf("<!--")).replace(/\s+/g, " ");
  assert.match(comment, /count-views/);
  assert.match(comment, new RegExp(`README[^.]*"${HEADING}"`));
});
