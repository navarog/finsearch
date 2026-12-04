// What the consent bar tells a visitor is collected. The same test is in
// wyrmsearch and finsearch, like the sentence; expeditions has its own.
//
// The sentence has to hold for what Google's tag sends by itself, not for
// what the site's code hands to it. It describes the tag with "Enhanced
// measurement" switched off in the Analytics property, as Google served it
// on 4 Dec 2026 (the copy read was fetched at 09:34 UTC). If a module is
// switched on again, the sentence must be measured and written again.
// On a local build, with every outside request stopped, that tag asked to
// send:
//   page_view        on each page load, with the address as it stands then
//   user_engagement  when the page is left, with the time spent on it and
//                    the address as it stands then, which holds a search
//                    typed and the filters switched since the load
// and nothing for scrolling, for a click on a link, or at the moment a
// search is typed or a filter switched. Until that morning the modules were
// on, and the tag also sent scroll, click (on a link to another host) and
// view_search_results, and a page_view on every change of the address; the
// sentence then named scrolling and clicks.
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
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/consent/ConsentBanner.jsx", import.meta.url), "utf8");
const paragraphs = [...source.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1].replace(/\s+/g, " ").trim());

// The sentence that was read against the tag, whole.
const CHECKED =
  "If you accept, Google Analytics counts visits and page views, with each page's address (which can include your search) " +
  "and the time you spend on it. After you decline, nothing you do is sent to Google Analytics. " +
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
  assert.match(said, /each page's address \(which can include your search\)/);
  assert.match(said, /the time you spend on it\b/);
});

test("the consent bar names nothing the tag was not seen to send", () => {
  // With Enhanced measurement off the tag sent nothing for scrolling or for
  // a click.
  assert.doesNotMatch(paragraphs[0], /scroll|click/i);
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
