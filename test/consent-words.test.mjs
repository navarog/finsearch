// What the consent bar tells a visitor is collected. The same test is in
// wyrmsearch, finsearch and expeditions, like the bar itself.
//
// The sentence has to hold for what Google's tag sends by itself, not only for
// what the site's code hands to it. On 4 Dec 2026 the tags Google served for
// the three sites had every "Enhanced measurement" module switched on, and on
// a local build, with every outside request stopped, they asked to send:
//   page_view            on a load and on every change of the address the
//                        tag sees, with the address (on wyrmsearch and
//                        finsearch it holds the search and the filters) and
//                        the address before
//   view_search_results  on a load, with the search text found in the address
//   scroll               at most once per page load, when the bottom of the
//                        window is 90% of the way down the page as the page
//                        stands at that moment: on load when the list fits
//                        the window; on a long list, which grows as one
//                        scrolls, it depends on how fast one scrolls
//   click                on a link to another host, with the link's address
//   user_engagement      when the page is left, with the time spent on it
// An earlier sentence ended "Nothing else is collected", which those settings
// do not keep. If Enhanced measurement is switched off in the Analytics
// properties the sentence can be shorter again; look at what the tag sends
// before changing it, and change this test with it.
//
// Decline. On a first visit nothing is asked of Google at all
// (e2e/consent.spec.mjs). The bar is also shown from the footer's "Analytics
// choice", after an earlier yes, and there the same tags did one thing more:
// they hold a scroll or a click for up to about five seconds before sending
// it, and a hit already held still left after the Decline, or when the page
// was left. Nothing done after the Decline was in any request. So the sentence
// says "After you decline, nothing you do is sent", and not "If you decline,
// nothing is sent".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/consent/ConsentBanner.jsx", import.meta.url), "utf8");
const paragraphs = [...source.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1].replace(/\s+/g, " ").trim());

// The sentence that was read against the tag, whole.
const CHECKED =
  "If you accept, Google Analytics counts visits and page views (with each page's address, which can include your search), " +
  "scrolling, and clicks on links that leave the site. After you decline, nothing you do is sent to Google Analytics. " +
  "The site works the same either way.";

test("the consent bar has one sentence about what is collected", () => {
  assert.equal(paragraphs.length, 1, "expected one <p> in ConsentBanner.jsx");
  assert.doesNotMatch(paragraphs[0], /[{}<>]/, "the paragraph should be plain text, so this test reads all of it");
});

test("the consent bar does not promise that nothing else is collected", () => {
  assert.doesNotMatch(paragraphs[0], /nothing (else|more)\b|\bonly\b|no other/i);
});

test("the consent bar names what Google's tag sends after Accept", () => {
  const said = paragraphs[0];
  assert.match(said, /^If you accept, Google Analytics counts visits and page views\b/);
  assert.match(said, /each page's address, which can include your search/);
  assert.match(said, /\bscrolling\b/);
  assert.match(said, /clicks on links that leave the site/);
});

test("the consent bar promises for Decline what holds after a later Decline too", () => {
  const said = paragraphs[0];
  assert.match(said, /After you decline, nothing you do is sent to Google Analytics\./);
  // Not true from the footer: a hit the tag already holds still leaves.
  assert.doesNotMatch(said, /nothing (is|will be|gets) sent/i);
});

test("the consent bar says the sentence that was checked, and no other", () => {
  // The tests above know some wordings of a promise; a new one in other words
  // would pass them. Any change of the sentence stops here, so that it is read
  // against what the tag sends before this constant follows it.
  assert.equal(paragraphs[0], CHECKED);
});
