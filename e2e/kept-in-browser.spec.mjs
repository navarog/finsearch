// What a visit leaves in the visitor's browser, walk by walk. The site asks
// the visitor nothing before it shows the cards, and that rests on what it
// keeps and asks: one name in localStorage once the visitor has picked a
// language, nothing else in any store, no cookie, and no host but its own
// and the two count addresses (e2e/kept.mjs has the list, whole). Each test
// here is a walk through the site; after it the browser holds exactly what
// the list says, the page has asked exactly the hosts the list names, and
// nothing on the page asks the visitor anything.
//
// The walks: a first visit with nothing pressed; a search and each kind of
// filter; the cards, and what opens on one; a language picked, then the
// plain address; a link that names a language; the note on a translated
// text; an address with `q`; Back and Forward; the page shown again by Back; a link
// to a sister site. The build is shown as the published site with both
// count addresses, where every load is counted, so the count's requests are
// part of every walk; the first walk is tried on the local build as well.
// Runs at 1280x800 and 390x844.
//
// A new name in a store, a cookie or a request to another host fails the
// walk that meets it; if it is meant, it belongs in e2e/kept.mjs and in the
// README's part "What is counted" first. The same file in wyrmsearch,
// finsearch and expeditions (test/count-pins.test.mjs pins it); what
// differs between the sites is in e2e/kept.site.mjs.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, expectNothingAskedOfGoogleAnalytics, keptInBrowser, pageAtRest, runLaterTimers, LIVE, NOTHING_KEPT, VIEWS, VISITS } from "./fixtures.mjs";
import { LANGUAGE, LINKED, expectNothingAsks, hostsAsked, inBrowser } from "./kept.mjs";
import count from "./count.site.mjs";
import ships from "./languages.site.mjs";
import site from "./kept.site.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const NAME = JSON.parse(read("package.json")).name;
const SISTER = JSON.parse(read("src/footer/sites.json")).find((other) => other.id !== NAME);
// A language the site ships, to pick and to name in an address.
const CODE = ships.languages[0]?.code;

const entries = (page) => page.locator(".cards-container > *");
const searchBox = (page) => page.locator(".search-container input").first();
const chips = (page) => page.locator(".kind-chip");
const showAll = (page) => page.locator(".kinds-shown .kinds-button");
/** What the list shows now: the text of each entry drawn, in the list's order. */
const drawn = (page) => entries(page).allTextContents();
const expectLanguage = (page, code) => expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${code}$`, "i"));

async function open(page, address = "./") {
  await page.goto(address);
  await expect(searchBox(page)).toBeVisible();
  await pageAtRest(page);
}

/**
 * Further down the list: scrolls once to the end of what is drawn, then only
 * looks until the list has grown by its next cards (or stands at its end,
 * where the footer is drawn), and then waits for their pictures. The list
 * grows a moment after the scroll, not with it, so a walk that only waited
 * for the page to rest could open its next address while the new cards'
 * pictures were still on their way, and the browser cuts those off. One
 * scroll and no more: a scroll made again once the cards are there moves the
 * page further and calls for cards that no look here waits for.
 */
async function further(page) {
  const before = await entries(page).count();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(async () => {
    const grown = (await entries(page).count()) > before;
    const atItsEnd = (await page.getByRole("contentinfo").count()) > 0;
    expect(grown || atItsEnd, "the list grows by its next cards, or stands at its end").toBe(true);
  }).toPass();
  await pageAtRest(page);
}

/** Every host the page asks, from now on. */
function hostsOf(page) {
  const hosts = new Set();
  page.context().on("request", (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol === "http:" || protocol === "https:") hosts.add(host);
  });
  return hosts;
}

/** Picks `code` in the picker. */
async function pick(page, code) {
  await page.locator(".language-button").click();
  const row = page.locator(`.language-panel .language-all .language-row[data-code="${code}"]`);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page.locator(".language-panel")).toHaveCount(0);
  await expectLanguage(page, code);
}

/**
 * The end of a walk: once everything the page would ask for in the next ten
 * seconds has been asked, the browser holds what the list says, the page
 * has asked the list's hosts and no other but for the links that were
 * followed (`followed`, each stopped by the suite), and nothing on the page
 * asks the visitor anything.
 */
async function expectAsListed(page, hosts, { picked = false, followed = [], own = [LIVE, VISITS, VIEWS] } = {}) {
  await runLaterTimers(page);
  expect(await keptInBrowser(page), "what the browser keeps").toEqual(inBrowser({ picked }));
  const listed = hostsAsked(own[0], own.slice(1));
  expect([...hosts].filter((host) => !listed.includes(host)).sort(), "hosts asked besides the site's own and the count's").toEqual(followed.map((address) => new URL(address).host).sort());
  for (const address of followed) expect(LINKED, `a link that was followed leads to ${address}`).toContain(new URL(address).host);
  expect(page.context().elsewhere.map((address) => address.split("?")[0]).sort(), "requests the suite stopped").toEqual(
    followed.filter((address) => new URL(address).host !== new URL(own[0]).host).map((address) => address.split("?")[0]).sort()
  );
  expectNothingAskedOfGoogleAnalytics(page.context());
  await expectNothingAsks(page, expect);
  expectHealthyPage(page);
}

test("the list of what is kept says nothing is kept until a language is picked, and then one name", () => {
  expect(inBrowser()).toEqual(NOTHING_KEPT);
  expect(inBrowser({ picked: true })).toEqual({ ...NOTHING_KEPT, localStorage: [`${NAME}.language`] });
  expect(LANGUAGE).toBe(`${NAME}.language`);
});

test.describe("on a local build, which counts nothing", () => {
  test("a first visit with nothing pressed leaves nothing in the browser and asks the site's own host alone", async ({ page, baseURL }) => {
    const hosts = hostsOf(page);
    await page.clock.install();
    await open(page);
    for (let i = 0; i < 3; i++) await further(page);
    await open(page, `./?${count.short}`);
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expectAsListed(page, hosts, { own: [baseURL] });
    expect([...hosts]).toEqual([new URL(baseURL).host]);
  });
});

test.describe("on the published site, where every load is counted", () => {
  test.use({ site: "views" });

  test.beforeEach(async ({ page }) => {
    // The page's timers are Playwright's, so runLaterTimers can run them ahead.
    await page.clock.install();
  });

  test("a first visit with nothing pressed leaves nothing in the browser and asks the site and the two count addresses alone", async ({ page, context }) => {
    const hosts = hostsOf(page);
    await open(page);
    for (let i = 0; i < 3; i++) await further(page);
    // A short list, by its address, down to the footer.
    await open(page, `./?${count.short}`);
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expectAsListed(page, hosts);
    // Control: the hosts were there to be seen, the count's two among them,
    // and the counter's answer, which sets a cookie, left none.
    expect([...hosts].sort()).toEqual(hostsAsked(LIVE, [VISITS, VIEWS]));
    expect(context.counted.length).toBe(4);
  });

  test("a search and each kind of filter leave nothing", async ({ page }) => {
    const hosts = hostsOf(page);
    await open(page);
    await searchBox(page).fill(site.word);
    await expect(page).toHaveURL(/find=/);
    await searchBox(page).fill("");
    // Every count chip, then all kinds again.
    for (const chip of await chips(page).all()) await chip.click();
    if (await showAll(page).count()) await showAll(page).first().click();
    // One control of every row of the panel, and the sorting's direction.
    const header = page.locator("#panel1-header");
    if ((await header.getAttribute("aria-expanded")) !== "true") await header.getByTestId("ExpandMoreIcon").click();
    await expect(header).toHaveAttribute("aria-expanded", "true");
    await pageAtRest(page);
    const rows = page.locator("#panel1-content .row");
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) {
      const first = row.locator(":scope > *").first();
      if (!(await first.count())) continue;
      await first.scrollIntoViewIfNeeded();
      await first.click();
    }
    const order = page.locator("#panel1-content .sort-order-toggle");
    if (await order.count()) await order.first().click();
    // "Has rulings", where the site has it.
    const rulings = page.locator(".rulings-filter label");
    if (await rulings.count()) await rulings.first().click();
    await expect(page).toHaveURL(/\?./);
    await expectAsListed(page, hosts);
  });

  test("the cards, and what opens on one, leave nothing", async ({ page }) => {
    const hosts = hostsOf(page);
    await open(page);
    // The list as a visit first draws it, with every kind in it.
    const whole = await drawn(page);
    for (const find of site.finds) {
      await searchBox(page).fill(find);
      await expect(entries(page).first()).toBeVisible();
      await pageAtRest(page);
    }
    await searchBox(page).fill("");
    for (const index of site.kindsAlone) {
      await chips(page).nth(index).click();
      await expect(entries(page).first()).toBeVisible();
      await pageAtRest(page);
      if (await showAll(page).count()) await showAll(page).first().click();
      // The page answers "Show all" in two steps: the line under the chips
      // changes with the click, and the list is drawn anew a moment later
      // (17 to 44 ms after the click on the three sites, measured on 2 Jan
      // 2027). Until then the cards of the one kind are still on the page.
      // Without this wait the walk took what opens on a card from one of
      // them, and that card left the page before the walk had scrolled to
      // it ("Element is not attached to the DOM"): on finsearch, where the
      // forage fish have rulings, in 260 of 300 runs with one worker and in
      // 165 of 300 with four. So the walk goes on once the list is the
      // whole list again.
      await expect.poll(() => drawn(page), { message: "the list with every kind in it again, as it was first drawn" }).toEqual(whole);
    }
    for (const { name, button, opened, then } of site.opens) {
      const mark = page.locator(button).first();
      await expect(mark, name).toBeVisible();
      await mark.scrollIntoViewIfNeeded();
      await mark.click();
      await expect(page.locator(opened).first(), name).toBeVisible();
      if (then) await page.locator(then).first().click();
      await pageAtRest(page);
      expect(await keptInBrowser(page), `what the browser keeps with ${name} open`).toEqual(inBrowser());
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(page.locator(opened)).toHaveCount(0);
    }
    await expectAsListed(page, hosts);
  });

  test("a language picked is kept under the site's one name, through the plain address, and English the same way", async ({ page }) => {
    test.skip(!ships.switch, "this site has no languages besides English");
    const hosts = hostsOf(page);
    await open(page);
    expect(await keptInBrowser(page)).toEqual(inBrowser());
    await pick(page, CODE);
    expect(await keptInBrowser(page)).toEqual(inBrowser({ picked: true }));
    expect(await page.evaluate((name) => localStorage.getItem(name), LANGUAGE)).toBe(CODE);
    // The plain address, loaded again: the pick is what the page is shown in.
    await pageAtRest(page);
    await open(page);
    await expectLanguage(page, CODE);
    expect(new URL(page.url()).search).toBe("");
    await pick(page, "en");
    expect(await page.evaluate((name) => localStorage.getItem(name), LANGUAGE)).toBe("en");
    await expectAsListed(page, hosts, { picked: true });
  });

  test("a language that a link names is shown and leaves nothing", async ({ page }) => {
    test.skip(!ships.switch, "this site has no languages besides English");
    const hosts = hostsOf(page);
    await open(page, `./?lang=${CODE}`);
    await expectLanguage(page, CODE);
    expect(await keptInBrowser(page)).toEqual(inBrowser());
    await open(page);
    await expectLanguage(page, "en");
    await expectAsListed(page, hosts);
  });

  test("the note on a translated text leaves nothing, and its button for a better translation asks no one until the form's tab opens", async ({ page, context }) => {
    test.skip(!ships.switch, "this site has no languages besides English");
    const hosts = hostsOf(page);
    await open(page, `./?lang=${CODE}`);
    await expectLanguage(page, CODE);
    const mark = page.locator(".translation-note-mark").first();
    await mark.scrollIntoViewIfNeeded();
    await mark.click();
    await expect(page.locator(".translation-note")).toBeVisible();
    await page.locator(".translation-note .translation-note-english").click();
    expect(await keptInBrowser(page)).toEqual(inBrowser());
    expect(context.elsewhere).toEqual([]);
    // The form is a page of GitHub's, in a new tab, which the suite stops:
    // a link the visitor follows.
    const tab = context.waitForEvent("page");
    await page.locator(".translation-note .correction-button").first().click();
    await (await tab).close();
    await page.bringToFront();
    await expect.poll(() => context.elsewhere.length).toBe(1);
    const form = context.elsewhere[0];
    expect(form.startsWith(`https://github.com/navarog/${NAME}/issues/new?`)).toBe(true);
    await expectAsListed(page, hosts, { followed: [form] });
  });

  test("an address with q, the name old links have for the search text, leaves nothing", async ({ page }) => {
    const hosts = hostsOf(page);
    await open(page, `./?q=${site.word}`);
    if (site.oldLinks) {
      // The site named the search text `q` at first: the link opens its
      // search, and the address then says `find`.
      await expect(searchBox(page)).toHaveValue(site.word);
      await expect.poll(() => new URL(page.url()).search).toBe(`?find=${site.word}`);
    } else {
      // The site never did: `q` is a parameter of others, and stays as it came.
      await expect(searchBox(page)).toHaveValue("");
      expect(new URL(page.url()).search).toBe(`?q=${site.word}`);
    }
    await expectAsListed(page, hosts);
  });

  test("Back and Forward through the changes of a view leave nothing", async ({ page }) => {
    const hosts = hostsOf(page);
    await open(page);
    await chips(page).first().click();
    await searchBox(page).fill(site.word);
    await expect(page).toHaveURL(/find=/);
    const changed = page.url();
    await page.goBack();
    await expect(page).not.toHaveURL(changed);
    await page.goForward();
    await expect(page).toHaveURL(changed);
    await expectAsListed(page, hosts);
  });

  test("the page shown again by Back leaves nothing", async ({ page }) => {
    const hosts = hostsOf(page);
    await open(page, `./?${count.short}`);
    // Another document of the site, then Back. Playwright's Chromium keeps
    // no page in its back/forward cache, so the page loads anew; the cached
    // return is played after it.
    await page.goto(new URL("robots.txt", LIVE).href);
    await page.goBack();
    await expect(searchBox(page)).toBeVisible();
    await pageAtRest(page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await expectAsListed(page, hosts);
  });

  test("a link to a sister site carries no cookie, and names the site alone while the address holds a view", async ({ page, context }) => {
    const hosts = hostsOf(page);
    // The sister sites are on the published site's host. The link's request
    // is read and answered here: no test opens a sister site.
    const followed = [];
    await context.route(SISTER.url, async (route) => {
      followed.push(await route.request().allHeaders());
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>a sister site, answered by the test</title>" });
    });
    for (const [address, referrer] of [
      ["./", LIVE],
      [`./?${count.short}`, `${new URL(LIVE).origin}/`],
    ]) {
      await open(page, address);
      const link = page.locator(".site-note a").first();
      await expect(link).toHaveAttribute("href", SISTER.url);
      await link.click();
      await page.waitForURL(SISTER.url);
      expect(followed.length, `the link's request from ${address}`).toBe(1);
      const headers = followed.pop();
      expect(headers.cookie, `the Cookie header from ${address}`).toBeUndefined();
      expect(headers.referer, `the Referer header from ${address}`).toBe(referrer);
    }
    // Back on the site: nothing was left by the way out.
    await open(page);
    await expectAsListed(page, hosts);
  });
});
