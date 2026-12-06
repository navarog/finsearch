// What the consent bar tells a visitor is collected. The sentence is the
// same in all three React repos (test/consent.test.mjs pins the file), and
// so is this test.
//
// The sentence has to hold for what Google's tag sends by itself, not for
// what the site's code hands to it. It describes the tag with "Enhanced
// measurement" switched off in the Analytics property, as Google served it
// on 4 Dec 2026 (the copy read was fetched at 09:34 UTC). If a module is
// switched on again, the sentence must be measured and written again.
// On a local build, with every outside request stopped, that tag asked to
// send:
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
// (e2e/consent.spec.mjs). The bar is also shown from the footer's "Analytics
// choice", after an earlier yes, and there the same tag did one thing more:
// it holds the page view of a page loaded later in a visit for about five
// seconds before sending it, and a page view already held still left after
// the Decline, or when the page was left. Nothing done after the Decline was
// in any request. So the sentence says "After you decline, nothing you do is
// sent", and not "If you decline, nothing is sent".
//
// Where visits are counted without cookies, for every visitor (src/count/
// count.mjs), the bar says so first: a paragraph of its own in front of the
// sentence about Google Analytics, which stays word for word, and a heading
// that asks about Google Analytics by name. That paragraph is the count's
// own line, one of two sentences; this test holds both whole, and
// test/count.test.mjs and e2e/count.spec.mjs hold them against what the
// count sends. Where nothing is counted that way the bar is as it was.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/consent/ConsentBanner.jsx", import.meta.url), "utf8");
const paragraphs = [...source.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1].trim());

// The sentence is one text of the lookup (src/i18n/i18n.mjs): the <p> holds
// `{t("…")}` and nothing else, and what is read here is the text inside,
// which is what the English site shows.
const textOf = (paragraph) => {
  const text = /^\{t\(("(?:[^"\\]|\\.)*")\)\}$/.exec(paragraph ?? "");
  return text ? JSON.parse(text[1]) : null;
};
const SAID = textOf(paragraphs[1]);

// The sentence that was read against the tag, whole.
const CHECKED =
  "If you accept, Google Analytics counts visits and page views, with each page's address and the time you spend on it. " +
  "After you decline, nothing you do is sent to Google Analytics. " +
  "The site works the same either way.";

// The count's line: every text the count's own file hands to the lookup.
const counter = readFileSync(new URL("../src/count/count.mjs", import.meta.url), "utf8");
const COUNT_SAID = [...counter.matchAll(/\bt\(("(?:[^"\\]|\\.)*")\)/g)].map((m) => JSON.parse(m[1]));

// The two sentences that were read against what the count sends, whole: the
// first where page views are counted as well, the second where visits are.
const COUNT_CHECKED = [
  "Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. " +
    "That count stores nothing in your browser.",
  "Every visit is counted without cookies by GoatCounter, with the site you came from and your country. " +
    "That count stores nothing in your browser.",
];

test("the consent bar has two paragraphs: the count's line, where there is a count, and the sentence about Google Analytics", () => {
  assert.equal(paragraphs.length, 2, "expected two <p> in ConsentBanner.jsx");
  // The first is drawn only where a count is sent, and is the count's own
  // line, which the footer shows too.
  assert.equal(paragraphs[0], "{counted}");
  assert.match(source, /const counted = countLine\(t\);/);
  assert.match(source, /\{counted && <p>\{counted\}<\/p>\}/);
  assert.notEqual(SAID, null, "the second paragraph should be one text of the lookup and nothing else, so this test reads all of it");
  assert.doesNotMatch(SAID, /[{}<>]/, "the sentence should be plain text, with nothing put into it");
});

test("the heading asks about Google Analytics by name where visits are counted without it, and as before where they are not", () => {
  assert.match(
    source,
    /<h2 id="consent-heading">\{counted \? t\("May Google Analytics count your visit too\?"\) : t\("May we count your visit\?"\)\}<\/h2>/
  );
});

test("the count's line is one of the two sentences that were checked, and no other", () => {
  assert.deepEqual(COUNT_SAID, COUNT_CHECKED);
});

test("the consent bar does not promise that nothing else is collected", () => {
  for (const said of [SAID, ...COUNT_SAID]) assert.doesNotMatch(said, /nothing (else|more)\b|\bonly\b|no other/i);
});

test("the consent bar names what Google's tag sends after Accept", () => {
  const said = SAID;
  assert.match(said, /^If you accept, Google Analytics counts visits and page views\b/);
  assert.match(said, /each page's address and the time you spend on it\b/);
});

test("the consent bar names nothing the tag was not seen to send", () => {
  // With Enhanced measurement off the tag sent nothing for scrolling or for
  // a click, and on this site it is given the address without the search.
  assert.doesNotMatch(SAID, /scroll|click|search/i);
});

test("the consent bar promises for Decline what holds after a later Decline too", () => {
  const said = SAID;
  assert.match(said, /After you decline, nothing you do is sent to Google Analytics\./);
  // Not true from the footer: a hit the tag already holds still leaves.
  for (const any of [said, ...COUNT_SAID]) assert.doesNotMatch(any, /nothing (is|will be|gets) sent/i);
});

test("the consent bar says the sentence that was checked, and no other", () => {
  // The tests above know some wordings of a promise; a new one in other words
  // would pass them. Any change of the sentence stops here, so that it is read
  // against what the tag sends before this constant follows it.
  assert.equal(SAID, CHECKED);
});
