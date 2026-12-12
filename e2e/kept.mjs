// What a visit leaves in the visitor's browser, and which hosts a visit asks
// by itself: the whole list, in one place. e2e/kept-in-browser.spec.mjs
// walks through the site and compares what it finds with this list, and
// test/what-is-counted.test.mjs holds the README's part "What is counted" to
// the same list. A change of what the site keeps or asks is a change here,
// and those two say so.
//
// This file is data and two small checks: it asks for no browser, so the
// data tests can read it too. The same file in wyrmsearch, finsearch and
// expeditions (test/count-pins.test.mjs pins it).
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;

/**
 * Everything the site keeps in a visitor's browser: one entry. No cookie,
 * nothing in sessionStorage, no IndexedDB, no cache and no worker.
 *
 * `sentTo` is said in the words of the footer's sentence about a picked
 * language ("the site sends it to no one else"), which e2e/footer.spec.mjs
 * holds in a browser. The README's part "Languages" says what that sentence
 * does not speak of: the site's own host is asked for the files of the
 * language shown, and the form for a better translation is opened with the
 * language in its address, at the visitor's own press.
 */
export const KEPT = [
  {
    where: "localStorage",
    name: `${SITE}.language`,
    holds: "the code of the language the visitor picked",
    when: "the visitor picks a language, in the picker or in the line of a first visit",
    until: "the visitor clears the site's data in the browser",
    sentTo: "no one else",
  },
];

/** The name a picked language is kept under. */
export const LANGUAGE = KEPT[0].name;

/**
 * What `keptInBrowser` (e2e/fixtures.mjs) reads after a visit: nothing at
 * all, or the one name once the visitor has picked a language.
 */
export const inBrowser = ({ picked = false } = {}) => ({
  cookies: [],
  documentCookie: "",
  localStorage: picked ? [LANGUAGE] : [],
  sessionStorage: [],
  indexedDB: [],
  caches: [],
  workers: 0,
});

/**
 * The hosts a visit asks by itself, by the address the build is shown under
 * (`own`) and the count addresses in its page (none on a build that counts
 * nothing). Every other host is asked only when the visitor follows a link.
 */
export const hostsAsked = (own, countAddresses = []) => [...new Set([own, ...countAddresses].map((address) => new URL(address).host))].sort();

/** The hosts the site links to: asked when a visitor follows a link, never before. */
export const LINKED = ["github.com", "navarog.github.io", "stonemaiergames.com"];

// What the page asked a visitor until 12 December 2026: the question about
// Google Analytics and its two answers, between the search panel and the
// cards, and the footer's button that brought the question back.
export const ASKED_ONCE = ["May Google Analytics count your visit?", "May we count your visit?", "Accept", "Decline", "Analytics choice"];
// Where the page has a button: in the search panel, in the line of a first
// visit, in the row under the panel, in a note above the cards, on a card
// and in the footer. The question's two buttons stood in none of these.
const WITH_BUTTONS = ".search-container, .first-visit, .page-bar, .hidden-matches, .suggestion-note, .cards-container, footer";

/**
 * Holds that the page asks the visitor nothing, in whatever language it is
 * shown: the question's box is not there, no text of it or of its answers,
 * no button outside the places that have buttons, and none in the footer's
 * last line, where "Analytics choice" stood. `expect` is the test's own.
 */
export async function expectNothingAsks(page, expect, where = "the page") {
  await expect(page.locator(".consent-banner"), `${where}: the question's box`).toHaveCount(0);
  for (const text of ASKED_ONCE) await expect(page.getByText(text, { exact: true }), `${where}: "${text}"`).toHaveCount(0);
  const stray = await page.locator("#root button").evaluateAll((buttons, places) => buttons.filter((button) => !button.closest(places)).map((button) => button.outerHTML.slice(0, 120)), WITH_BUTTONS);
  expect(stray, `${where}: buttons outside the places that have buttons`).toEqual([]);
  const footer = page.locator("footer.site-footer");
  if (await footer.count()) await expect(footer.locator(":scope > p:last-child button"), `${where}: a button in the footer's last line`).toHaveCount(0);
}
