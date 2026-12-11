// The analytics question: nothing goes to Google before an answer or after
// "Decline", the tag loads after "Accept", the answer is remembered, the
// footer link asks again, and the banner never covers the search box or the
// first row of cards. Runs at 1280x800 and 390x844, and at 320 px where
// noted. Analytics requests are aborted by the fixtures; `analyticsBlocked`
// counts the attempts. The tests wait for states, not for the network to go
// quiet: a tag request that should come is waited for. Before a request that
// should not come is ruled out, the page's own timers for the next ten
// seconds are run at once (Playwright's clock), so a tag loaded late is
// caught too; then the page itself shows no tag script and no gtag, and no
// request went out. The same file is in wyrmsearch, finsearch and expeditions.
//
// Every test runs twice (playwright.config.mjs). On a local build nothing is
// counted and the question asks as it did before there was a count. As the
// published site every visit is counted without cookies (src/count/count.mjs),
// whatever the answer: the question asks about Google Analytics by name, and
// each page load sends the counter's stand-in the same requests for a visitor
// who has not answered, who declined and who accepted. In both, the browser
// keeps nothing but the answer itself: no cookie of any host, and no name in
// any storage but the one the answer is kept under. The question's size and
// its words are held by e2e/consent-one-line.spec.mjs.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest, runLaterTimers, countOfALoad, countRequests, heading, keptInBrowser, NOTHING_KEPT } from "./fixtures.mjs";

const SITE = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;
const ID = readFileSync(new URL("../src/App.js", import.meta.url), "utf8").match(/measurementId="(G-[A-Z0-9]+)"/)[1];
const TAG = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
const KEY = `${SITE}.analytics-choice`;

// How the build is shown to the test that is running: "local" or "published".
const shown = () => test.info().project.use.site ?? "local";

const banner = (page) => page.getByRole("region", { name: heading(shown()) });
const accept = (page) => banner(page).getByRole("button", { name: "Accept" });
const decline = (page) => banner(page).getByRole("button", { name: "Decline" });
const cards = (page) => page.locator(".cards-container > *");
const searchBox = (page) => page.locator(".search-container input").first();
const footer = (page) => page.getByRole("contentinfo");
const choiceLink = (page) => footer(page).getByRole("button", { name: "Analytics choice" });

// The page's timers are Playwright's, so runLaterTimers can run them ahead.
// Time still passes as usual until then.
test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

async function open(page) {
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
  await pageAtRest(page);
}

/** The tag scripts on the page and whether the snippet ran: the only way the
 * site asks Google for anything. */
const tagOnPage = (page) =>
  page.evaluate(() => ({
    scripts: [...document.scripts].filter((s) => s.src.startsWith("https://www.googletagmanager.com/")).map((s) => s.src),
    gtag: typeof window.gtag !== "undefined" || !!window.dataLayer,
  }));
const NO_TAG = { scripts: [], gtag: false };

/** Waits until the context has asked for exactly these tag requests. */
const tagRequests = (context, expected) =>
  expect.poll(() => context.analyticsBlocked, { message: "tag requests" }).toEqual(expected);

const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.choice ?? null, KEY);

// What the browser keeps once an answer is given: the answer, and nothing
// else anywhere.
const ONLY_THE_ANSWER = { ...NOTHING_KEPT, localStorage: [KEY] };

/** The counter's stand-in has heard the count of so many page loads, the
 * same requests for each (on a local build none); no count carried a cookie
 * or named the page it was sent from; and no other host was asked. */
async function counted(context, loads) {
  await expect.poll(() => countRequests(context), { message: `the count of ${loads} page load(s)` }).toEqual(Array(loads).fill(countOfALoad(shown())).flat());
  for (const { headers } of context.counted) expect([headers.cookie, headers.referer]).toEqual([undefined, undefined]);
  expect(context.elsewhere, "requests to other hosts").toEqual([]);
}

test("nothing is requested from Google before an answer", async ({ page, context }) => {
  await open(page);
  await expect(banner(page)).toBeVisible();
  await expect(banner(page).getByRole("heading")).toHaveText(heading(shown()));
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual(NO_TAG);
  expect(context.analyticsBlocked).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  // Nothing is kept in the browser, by the site or from the counter's answer.
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
  await counted(context, 1);
  expectHealthyPage(page);
});

test("after Decline nothing is requested, also after a reload", async ({ page, context }) => {
  await open(page);
  await decline(page).click();
  await expect(banner(page)).toHaveCount(0);
  await searchBox(page).fill("a");
  await pageAtRest(page);
  expect(await stored(page)).toBe("denied");
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual(NO_TAG);
  // The "no" is kept under its one name, and nothing else is. The answer and
  // the search sent the counter nothing more.
  expect(await keptInBrowser(page)).toEqual(ONLY_THE_ANSWER);
  await counted(context, 1);
  await page.reload();
  await expect(cards(page).first()).toBeVisible();
  await pageAtRest(page);
  await expect(banner(page)).toHaveCount(0);
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual(NO_TAG);
  expect(context.analyticsBlocked).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  expect(await keptInBrowser(page)).toEqual(ONLY_THE_ANSWER);
  // Counted like any other visitor: the second page load as the first.
  await counted(context, 2);
  expectHealthyPage(page);
});

test("Accept loads this site's tag once, and again after a reload", async ({ page, context }) => {
  await open(page);
  const tag = page.waitForRequest(TAG);
  await accept(page).click();
  await tag;
  await expect(banner(page)).toHaveCount(0);
  expect(await stored(page)).toBe("granted");
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual({ scripts: [TAG], gtag: true });
  await tagRequests(context, [TAG]);
  // The same snippet that was in index.html: js, then config with this id.
  // A site that keeps its view in the address also tells the tag the page's
  // address, without the view (setPageAddress in consent.js). On this plain
  // visit that is the address the tag reads by itself: no port, no fragment.
  const queued = await page.evaluate(() => window.dataLayer.map((args) => [...args][0] === "config" ? [...args] : [...args][0]));
  const { protocol, hostname, pathname } = new URL(page.url());
  expect([
    ["js", ["config", ID]],
    ["js", ["config", ID, { page_location: `${protocol}//${hostname}${pathname}` }]],
  ]).toContainEqual(queued);
  // The count is as for a visitor who has not answered: the "yes" sent the
  // counter nothing more, and the tag is handed nothing of the count.
  await counted(context, 1);

  await pageAtRest(page);
  await page.reload();
  await expect(cards(page).first()).toBeVisible();
  await pageAtRest(page);
  await expect(banner(page)).toHaveCount(0);
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual({ scripts: [TAG], gtag: true });
  await tagRequests(context, [TAG, TAG]);
  await counted(context, 2);
  expect(await page.evaluate(() => JSON.stringify(window.dataLayer.map((args) => [...args])))).not.toMatch(/goatcounter|count-vi/i);
  expectHealthyPage(page);
});

test("the footer link asks again, and a later No switches the tag off", async ({ page, context }) => {
  await open(page);
  await accept(page).click();
  await tagRequests(context, [TAG]);
  await searchBox(page).fill("qqzzxxvv");
  await expect(footer(page)).toBeVisible();
  await choiceLink(page).focus();
  await page.keyboard.press("Enter");
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toBeFocused();
  await expect(banner(page)).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(accept(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(decline(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(banner(page)).toHaveCount(0);
  // Focus goes back where the visitor came from.
  await expect(choiceLink(page)).toBeFocused();
  expect(await stored(page)).toBe("denied");
  expect(await page.evaluate((id) => window[`ga-disable-${id}`], ID)).toBe(true);
  // A fresh visit (the address may keep the empty search, so not a reload).
  await pageAtRest(page);
  await open(page);
  await expect(banner(page)).toHaveCount(0);
  // One tag request from the Accept, none on the next visit.
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual(NO_TAG);
  expect(context.analyticsBlocked).toEqual([TAG]);
  // Two page loads, two counts: the question from the footer and the two
  // answers sent the counter nothing.
  await counted(context, 2);
  expectHealthyPage(page);
});

test("a yes older than 180 days is asked again, and loads nothing meanwhile", async ({ page, context }) => {
  const old = new Date(Date.now() - 181 * 24 * 60 * 60 * 1000).toISOString();
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ choice: "granted", date: old })]);
  await open(page);
  await expect(banner(page)).toBeVisible();
  await runLaterTimers(page);
  expect(await tagOnPage(page)).toEqual(NO_TAG);
  expect(context.analyticsBlocked).toEqual([]);
  await counted(context, 1);
});

test("the keyboard reaches both answers in order, with a visible focus ring", async ({ page }) => {
  await open(page);
  await searchBox(page).focus();
  const order = [];
  for (let i = 0; i < 30 && order.length < 2; i++) {
    await page.keyboard.press("Tab");
    const name = await page.evaluate(() => document.activeElement.closest(".consent-banner") && document.activeElement.textContent);
    if (name) order.push(name);
  }
  expect(order).toEqual(["Accept", "Decline"]);
  const ring = await decline(page).evaluate((b) => {
    const s = getComputedStyle(b);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);
});

test("an answer given with the keyboard moves the focus on to the search box", async ({ page }) => {
  await open(page);
  await decline(page).focus();
  await page.keyboard.press("Enter");
  await expect(banner(page)).toHaveCount(0);
  await expect(searchBox(page)).toBeFocused();
});

test("an answer given with a tap leaves the focus alone", async ({ page }) => {
  await open(page);
  await accept(page).click();
  await expect(banner(page)).toHaveCount(0);
  await expect(searchBox(page)).not.toBeFocused();
});

test("both answers look the same", async ({ page }) => {
  await open(page);
  const look = (b) =>
    b.evaluate((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height), s.color, s.backgroundColor, s.fontSize, s.fontWeight, s.borderTopWidth, s.borderTopColor];
    });
  expect(await look(decline(page))).toEqual(await look(accept(page)));
});

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const width of [null, 320]) {
  test(`the banner covers neither the search box nor the first row of cards${width ? ` at ${width} px` : ""}`, async ({ page }) => {
    if (width) await page.setViewportSize({ width, height: 640 });
    await open(page);
    const box = await banner(page).boundingBox();
    const others = [await searchBox(page).boundingBox()];
    const first = await cards(page).first().boundingBox();
    for (const card of await cards(page).all()) {
      const b = await card.boundingBox();
      if (Math.abs(b.y - first.y) < 2) others.push(b);
    }
    for (const other of others) expect(overlaps(box, other), JSON.stringify({ box, other })).toBe(false);
    // Nothing is drawn on top of the buttons, and nothing sticks out sideways.
    for (const button of [accept(page), decline(page)]) {
      const b = await button.boundingBox();
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [b.x + b.width / 2, b.y + b.height / 2]);
      expect(hit).toBe(await button.textContent());
    }
    const vw = page.viewportSize().width;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vw);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vw);
  });
}
