// The count without cookies (src/count/count.mjs), in the browser. The
// published site counts every visit at GoatCounter; a local build, a copy
// under another host name and a page inside a frame count nothing. So these
// tests show the build as the published site: the fixtures answer the
// published address from the build folder and the counter by a stand-in
// (`test.use({ site })`), and neither is ever asked. The stand-in keeps every
// request it is sent, whole.
//
// What is held: what one page load sends, to which address, and that it is
// built from fixed words; that nothing of the page's address, its title or
// the page a visitor came from but that page's host is in it; that it carries
// no cookie and no referrer header and that no cookie of the answer is kept;
// that using the page sends nothing more; that a counter which fails changes
// nothing for the visitor; that a hidden page waits and a frame sends
// nothing; that the footer says that visits are counted, with its link to
// what is counted, exactly where a count is sent, and the question asks about
// Google Analytics by name there and says nothing of the count itself; and
// that a browser of this suite stops every request to another host before it
// leaves. Each claim has a control beside it that makes the stand-in speak,
// so that a silent one cannot pass.
//
// Runs at 1280x800 and 390x844, the first visit at 1000x800 as well. The
// same file in wyrmsearch, finsearch and expeditions (test/consent.test.mjs
// pins it); what differs between them is in e2e/count.site.mjs.
import { readFileSync } from "node:fs";
import {
  test,
  expect,
  expectHealthyPage,
  pageAtRest,
  runLaterTimers,
  countOfALoad,
  countRequests,
  heading,
  keptInBrowser,
  serveBuildAt,
  standInForCounter,
  BUILT,
  KEPT_LANGUAGE,
  LIVE,
  NOTHING_KEPT,
  SAID,
  VIEWS,
  VISITS,
  WHAT_IS_COUNTED,
  WHAT_IS_COUNTED_AT,
} from "./fixtures.mjs";
import site from "./count.site.mjs";
import ships from "./languages.site.mjs";
import { CODE, languageFile, madeUp, speak } from "./made-up-language.mjs";

const NAME = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;
const SITES = JSON.parse(readFileSync(new URL("../src/footer/sites.json", import.meta.url), "utf8"));
const SISTER = SITES.find((other) => other.id !== NAME);
// Where the footer's link after the count's line leads: the README's part "What is counted", on the repository's page.
const README_PART = SITES.find((own) => own.id === NAME).source + WHAT_IS_COUNTED_AT;
const KEY = `${NAME}.analytics-choice`;
const OLD_HEADING = heading("local");
// A word no card holds, to stand wherever a visitor's own words can stand.
const WORD = "zzsecretzz";

const cards = (page) => page.locator(".cards-container > *");
const searchBox = (page) => page.locator(".search-container input").first();
const chips = (page) => page.locator(".search-count");
const footer = (page) => page.getByRole("contentinfo");
const choiceLink = (page) => footer(page).getByRole("button", { name: "Analytics choice" });
const question = (page, name) => page.getByRole("region", { name });
const paragraphs = (locator) => locator.locator("p").allTextContents();
// The footer's line about the count as the page has it: the line, then the words of its link.
const withLink = (said, link = WHAT_IS_COUNTED) => `${said} ${link}`;
const countLine = (page, said = SAID.visits) => footer(page).locator("p").filter({ hasText: said });
// The question says nothing of the count without cookies: one line, no paragraph, not the counter's name.
async function expectOnlyTheLine(bar) {
  await expect(bar).toBeVisible();
  expect(await paragraphs(bar)).toEqual([]);
  await expect(bar).not.toContainText(/GoatCounter|cookie/i);
}
// The footer's lines between the notice and its last line, which has the
// links: what the page says of counting and of keeping, and nothing else.
const afterNotice = (lines) => lines.slice(lines.findIndex((line) => /^This is not an official Stonemaier Games app/.test(line)) + 1, -1);
// Of keeping: the line about a visitor's choice of a language, on a site
// whose page says that it has languages (src/footer/Footer.jsx).
const KEPT = ships.switch ? [KEPT_LANGUAGE] : [];

async function open(page, address = "./", options) {
  await page.goto(address, options);
  await expect(searchBox(page)).toBeVisible();
  await pageAtRest(page);
}

/** The counter has heard exactly `expected`, also once everything the page would send later has been sent. */
async function expectCounted(page, expected) {
  await expect.poll(() => countRequests(page.context()), { message: "what the counter was sent" }).toEqual(expected);
  await runLaterTimers(page);
  expect(countRequests(page.context())).toEqual(expected);
}

/** Everything a request holds, as one text: its address as sent and as read, its headers and its body. */
const wholeOf = ({ url, headers, body }) => [url, decodeURIComponent(url), JSON.stringify(headers), body ?? ""].join("\n");

test.beforeEach(async ({ page }) => {
  // The page's timers are Playwright's, so runLaterTimers can run them ahead.
  await page.clock.install();
});

test.describe("the published site, as it is built", () => {
  test.use({ site: "published" });
  // The count is switched off by taking its line out of public/index.html.
  // Such a build counts nothing, and the group "without a count address" is
  // its test.
  test.skip(BUILT === "no address", "this build has no count address, so it counts nothing");

  test("a first visit sends the count once, asks no other host, and the question asks about Google Analytics by name", async ({ page, context }) => {
    const asked = new Set();
    page.on("request", (request) => asked.add(new URL(request.url()).origin));
    await open(page);
    await expectCounted(page, countOfALoad("published"));
    // The request for the visit, letter for letter: a POST without a body.
    expect(context.counted[0]).toMatchObject({ method: "POST", url: `${VISITS}?p=%2F&b=153`, body: null });
    // Only the site and its count addresses were asked for anything.
    expect([...asked].sort()).toEqual([...new Set([new URL(LIVE).origin, ...countOfALoad("published").map(([, address]) => new URL(address).origin)])].sort());
    expect(context.elsewhere).toEqual([]);
    expect(context.analyticsBlocked).toEqual([]);

    // The question asks about Google Analytics by name, in one line, and
    // says nothing of what is counted without it: the footer does.
    const bar = question(page, heading("published"));
    await expectOnlyTheLine(bar);
    await expect(question(page, OLD_HEADING)).toHaveCount(0);
    await searchBox(page).fill(WORD);
    await expect(countLine(page, SAID[BUILT])).toHaveText(withLink(SAID[BUILT]));
    expectHealthyPage(page);
  });
});

// The page as it ships: this site's count address in its first line, and the
// second line empty. Every count below is the visit alone: nothing is sent
// for a view, and the page says nothing of page views.
test.describe("the published site, counting visits", () => {
  test.use({ site: "visits" });

  const VISIT = ["POST", VISITS, { p: "/", b: "153" }];
  const visitFrom = (host) => ["POST", VISITS, { p: "/", r: host, b: "153" }];

  test("a browser of this suite stops the count before it leaves, when nothing stands in for the counter", async ({ page, context }) => {
    // The page holds the real count address. Without the stand-in a request
    // to it is one to another host, like any other.
    expect(VISITS).toMatch(/^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/);
    await standInForCounter(context, "none");
    const failed = [];
    page.on("requestfailed", (request) => failed.push([request.url(), request.failure().errorText]));
    await open(page);
    const expected = countOfALoad("visits").map(([, address, fields]) => `${address}?${new URLSearchParams(fields)}`);
    await expect.poll(() => context.elsewhere, { message: "requests stopped by the suite" }).toEqual(expected);
    await runLaterTimers(page);
    expect(context.elsewhere).toEqual(expected);
    // Stopped by the suite itself, not by a network that could not be reached.
    await expect.poll(() => failed).toEqual(expected.map((address) => [address, expect.stringContaining("net::ERR_BLOCKED_BY_CLIENT")]));
    expect(context.counted).toEqual([]);
    // The browser says so once for each request, and the page works.
    expect(page.problems.consoleErrors).toEqual(expected.map(() => expect.stringContaining("Failed to load resource")));
    await searchBox(page).fill(WORD);
    await expect(cards(page)).toHaveCount(0);
    expect(page.problems.ownFailures).toEqual([]);
  });

  test("the count carries no cookie and no referrer header, and no cookie of the answer is kept", async ({ page, context }) => {
    // A cookie for the counter's host is in the browser before the visit.
    const host = new URL(VISITS).hostname;
    await context.addCookies([{ name: "planted", value: "before-the-visit", domain: host, path: "/", secure: true, sameSite: "None" }]);
    await open(page);
    await expectCounted(page, [VISIT]);
    const { headers } = context.counted[0];
    expect(headers.cookie).toBeUndefined();
    expect(headers.referer).toBeUndefined();
    // What does travel with it: the host of the site, and no path.
    expect(headers.origin).toBe(new URL(LIVE).origin);
    // The stand-in's answer set a cookie, and the browser kept none: only the
    // planted one is there, and the page has nothing in any storage.
    expect(await keptInBrowser(page)).toEqual({ ...NOTHING_KEPT, cookies: [`planted (${host})`] });

    // Control: the same request as a page would send it by default. The
    // stand-in does see a cookie and a referrer, and its own cookie is kept.
    await page.evaluate((address) => fetch(`${address}?p=control`, { method: "POST", mode: "no-cors", credentials: "include" }), VISITS);
    await expect.poll(() => context.counted.length).toBe(2);
    expect(context.counted[1].headers.cookie).toBe("planted=before-the-visit");
    expect(context.counted[1].headers.referer).toBe(`${new URL(LIVE).origin}/`);
    expect((await keptInBrowser(page)).cookies.sort()).toEqual([`from-the-stand-in (${host})`, `planted (${host})`]);
  });

  test("nothing of the page's address, its title or the page a visitor came from is in the count, but that page's host", async ({ page, context }) => {
    const from = `https://forum.example/thread/${WORD}?find=${WORD}#${WORD}`;
    await open(page, site.addressWith(WORD), { referer: from });
    await expectCounted(page, [visitFrom("https://forum.example")]);
    // Control: the word was there to be read, in each place. (The site
    // itself takes a value it does not know out of the address; the search
    // and the parameters that are not its own stay.)
    expect(site.addressWith(WORD).split(WORD).length - 1).toBeGreaterThanOrEqual(5);
    const there = await page.evaluate(() => ({ search: window.location.search, fragment: window.location.hash, referrer: document.referrer, title: document.title }));
    expect(there.search).toContain(`find=${WORD}`);
    expect(there.search.split(WORD).length - 1).toBeGreaterThanOrEqual(2);
    expect(there.fragment).toBe(`#${WORD}`);
    expect(there.referrer).toBe(from.split("#")[0]);
    await expect(searchBox(page)).toHaveValue(WORD);
    expect(there.title.length).toBeGreaterThan(0);
    for (const request of context.counted) {
      expect(wholeOf(request)).not.toContain(WORD);
      expect(wholeOf(request)).not.toContain(there.title);
      expect(wholeOf(request)).not.toContain(encodeURIComponent(there.title));
    }
    expectHealthyPage(page);
  });

  // The page a visitor came from, as the browser gives it to the page, and
  // what the count is told of it.
  const live = new URL(LIVE).origin;
  for (const [name, referrer, told] of [
    ["a page of another site that passes on its whole address", `https://forum.example/thread/${WORD}?find=${WORD}`, "https://forum.example"],
    ["another site that passes on its host alone", "https://www.search.example/", "https://www.search.example"],
    ["a sister site with a search in its address", `${SISTER.url}?find=${WORD}&q=${WORD}`, SISTER.url],
    ["a page of the sites' host that is no sister site", `${live}/${WORD}/?find=${WORD}`, live],
    ["this site itself, with a view in its address", `${LIVE}?find=${WORD}`, null],
  ]) {
    test(`from ${name} the count is told ${told ? "the site and nothing more" : "nothing"}, also after a reload`, async ({ page, context }) => {
      const visit = told ? visitFrom(told) : VISIT;
      await open(page, "./", { referer: referrer });
      // Control: the page was given the whole address.
      expect(await page.evaluate(() => document.referrer)).toBe(referrer);
      await expectCounted(page, [visit]);
      // A reload keeps the page the visitor came from, and tells the same.
      await page.reload();
      await expect(searchBox(page)).toBeVisible();
      await pageAtRest(page);
      expect(await page.evaluate(() => document.referrer)).toBe(referrer);
      await expectCounted(page, [visit, visit]);
      for (const request of context.counted) expect(wholeOf(request)).not.toContain(WORD);
    });
  }

  test("a visitor who follows a link from another site's page is counted with that site's host", async ({ page, context }) => {
    // A page of another host, answered here, whose link passes on its whole
    // address, as a site can choose to.
    const from = `https://forum.example/thread/${WORD}?find=${WORD}`;
    await context.route("https://forum.example/**", (route) =>
      route.fulfill({ contentType: "text/html", body: `<!doctype html><title>${WORD}</title><a id="link" referrerpolicy="unsafe-url" href="${LIVE}">the card search</a>` })
    );
    await page.goto(from);
    await expect(page.locator("#link")).toHaveCount(1);
    await page.locator("#link").click();
    await expect(searchBox(page)).toBeVisible();
    expect(await page.evaluate(() => document.referrer)).toBe(from);
    await expectCounted(page, [visitFrom("https://forum.example")]);
    expect(wholeOf(context.counted[0])).not.toContain(WORD);
  });

  test("nothing a visitor does on the page is counted: a search, the filters, Back and Forward, the question and both answers", async ({ page, context }) => {
    await open(page);
    await expectCounted(page, [VISIT]);

    // A search typed letter by letter, a kind picked, the site's own filters.
    await searchBox(page).pressSequentially("power");
    await expect(page).toHaveURL(/find=power/);
    expect(await chips(page).count()).toBeGreaterThan(1);
    await chips(page).first().click();
    await site.useFilters(page);
    const filtered = page.url();
    // Back and Forward through the changes of the address.
    await page.goBack();
    await expect(page).not.toHaveURL(filtered);
    await page.goForward();
    await expect(page).toHaveURL(filtered);
    // The page shown again from the back/forward cache (played: Playwright's
    // Chromium keeps no page there), and hidden and seen again.
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    // "Accept", then the question again from the footer, then "Decline".
    await question(page, heading("visits")).getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => context.analyticsBlocked.length, { message: "the tag was asked for" }).toBe(1);
    await searchBox(page).fill(WORD);
    await expect(footer(page)).toBeVisible();
    await choiceLink(page).click();
    await question(page, heading("visits")).getByRole("button", { name: "Decline" }).click();
    await expect(question(page, heading("visits"))).toHaveCount(0);

    await expectCounted(page, [VISIT]);
    expect(wholeOf(context.counted[0])).not.toMatch(/power/);
  });

  for (const [how, errors] of [
    ["refused", 1],
    [429, 1],
    [500, 1],
    ["hanging", 0],
  ]) {
    test(`a counter that fails changes nothing for the visitor (${how})`, async ({ page, context }) => {
      await standInForCounter(context, how);
      await open(page);
      // Tried once, and not again.
      await expectCounted(page, [VISIT]);
      // The page works.
      await expect(cards(page).first()).toBeVisible();
      await searchBox(page).fill(WORD);
      await expect(cards(page)).toHaveCount(0);
      await expect(footer(page)).toContainText(SAID.visits);
      await expectCounted(page, [VISIT]);
      // Nothing is thrown at the page. A refusal or an error status is a line
      // in the browser's own console, one for the request, which no page can
      // keep out; a counter that does not answer leaves none.
      expect(page.problems.consoleErrors).toEqual(Array(errors).fill(expect.stringContaining("Failed to load resource")));
      expect(page.problems.ownFailures).toEqual([]);
    });
  }

  test("a hidden page is not counted until it is seen, and then once", async ({ page }) => {
    await page.addInitScript(() => {
      let state = "hidden";
      Object.defineProperty(Document.prototype, "visibilityState", { get: () => state, configurable: true });
      window.becomes = (next) => {
        state = next;
        document.dispatchEvent(new Event("visibilitychange"));
      };
    });
    await open(page);
    await expectCounted(page, []);
    await page.evaluate(() => window.becomes("visible"));
    await expectCounted(page, [VISIT]);
    await page.evaluate(() => window.becomes("hidden"));
    await page.evaluate(() => window.becomes("visible"));
    await expectCounted(page, [VISIT]);
  });

  for (const [name, outer] of [
    ["a page of another host", "https://frame.example/"],
    ["a page of the sites' own host", `${live}/framing-page/`],
  ]) {
    test(`inside a frame of ${name} nothing is counted, and the page says nothing of a count`, async ({ page, context }) => {
      await context.route(outer, (route) =>
        route.fulfill({ contentType: "text/html", body: `<!doctype html><title>outer</title><iframe src="${LIVE}" style="width:1200px;height:700px"></iframe>` })
      );
      await page.goto(outer);
      const inside = page.frameLocator("iframe");
      await expect(inside.locator(".search-container input").first()).toBeVisible();
      await expectOnlyTheLine(inside.getByRole("region", { name: OLD_HEADING }));
      await runLaterTimers(page);
      expect(context.counted).toEqual([]);
      expect(context.elsewhere).toEqual([]);
    });
  }

  test("a visitor's own browser, which is not automated, sends the visit without that mark", async ({ page, context }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true }));
    await open(page);
    await expectCounted(page, [["POST", VISITS, { p: "/" }]]);
    expect(context.counted[0].url).toBe(`${VISITS}?p=%2F`);
  });

  for (const answer of ["granted", "denied"]) {
    test(`a visitor who answered before (${answer}) is not asked again, and reads in the footer that visits are counted`, async ({ page }) => {
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ choice: answer, date: new Date().toISOString() })]);
      await open(page, `./?${site.short}`);
      await expectCounted(page, [VISIT]);
      await expect(page.getByRole("region")).toHaveCount(0);
      await expect(footer(page)).toBeVisible();
      // The count's line stands right after the notice, whole, and once,
      // with its link to what is counted. Between it and the line with the
      // footer's links stands the line about a kept language, where the site
      // has one, and nothing else.
      const lines = await paragraphs(footer(page));
      expect(lines.filter((line) => /counted|GoatCounter/.test(line))).toEqual([withLink(SAID.visits)]);
      expect(afterNotice(lines)).toEqual([withLink(SAID.visits), ...KEPT]);
      const line = countLine(page);
      await expect(line.getByRole("link")).toHaveText([WHAT_IS_COUNTED]);
      await expect(line.getByRole("link")).toHaveAttribute("href", README_PART);
      await expect(footer(page).locator("p").last().getByRole("button", { name: "Analytics choice" })).toBeVisible();
      // The question, opened from there, asks its one line and says nothing of that count.
      await choiceLink(page).click();
      await expectOnlyTheLine(question(page, heading("visits")));
      // Its own type is the footer's.
      const style = await line.evaluate((element) => {
        const own = getComputedStyle(element);
        const foot = getComputedStyle(element.closest("footer"));
        return own.fontSize === foot.fontSize && own.color === foot.color && own.fontWeight === "400";
      });
      expect(style).toBe(true);
    });
  }

  test("in another language the question asks and the footer says it in that language", async ({ page }) => {
    await speak(page, { file: languageFile() });
    await open(page, `./?lang=${CODE}&${site.short}`);
    await expect(page.locator("html")).toHaveAttribute("lang", CODE);
    await expectOnlyTheLine(question(page, madeUp(heading("visits"))));
    await expect(countLine(page, madeUp(SAID.visits))).toHaveText(withLink(madeUp(SAID.visits), madeUp(WHAT_IS_COUNTED)));
    await expect(page.getByText(SAID.visits)).toHaveCount(0);
    await expect(page.getByText(WHAT_IS_COUNTED)).toHaveCount(0);
  });

  // A first visit: the question is on the page with its one line, between
  // the search panel and the cards. Both answers, the search field,
  // every count chip and the controls beside them are what is at their own
  // middle, and each answer takes a click or a tap there.
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1000, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test(`on a first visit at ${size.width}x${size.height} the question is in nobody's way and both answers take a press at their middle`, async ({ page, context }, testInfo) => {
      await page.setViewportSize(size);
      const bar = question(page, heading("visits"));
      const middle = async (locator) => {
        await locator.scrollIntoViewIfNeeded();
        const box = await locator.boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const onTop = await locator.evaluate((element, [px, py]) => {
          const top = document.elementFromPoint(px, py);
          return element === top || element.contains(top);
        }, [x, y]);
        expect(onTop, `the control is what is at its own middle (${Math.round(x)}, ${Math.round(y)})`).toBe(true);
        return [x, y];
      };
      const press = async (locator) => {
        const [x, y] = await middle(locator);
        if (testInfo.project.use.hasTouch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };

      for (const [answer, kept] of [
        ["Accept", "granted"],
        ["Decline", "denied"],
      ]) {
        await page.evaluate((key) => localStorage.removeItem(key), KEY).catch(() => {});
        await open(page);
        await expectOnlyTheLine(bar);
        // The question covers none of them, and none of them the question.
        const controls = [searchBox(page), ...(await chips(page).all()), ...site.nearTheQuestion(page), ...(await page.locator(".site-note a").all())];
        expect(controls.length).toBeGreaterThanOrEqual(5);
        for (const control of controls) await middle(control);
        for (const name of ["Accept", "Decline"]) await middle(bar.getByRole("button", { name }));
        // Nothing sticks out sideways.
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
        const box = await bar.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width);

        await press(bar.getByRole("button", { name: answer }));
        await expect(bar).toHaveCount(0);
        expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).choice, KEY)).toBe(kept);
        await pageAtRest(page);
      }
      // Two page loads, two counts: the answers sent the counter nothing.
      await expectCounted(page, [VISIT, VISIT]);
      expect(context.elsewhere).toEqual([]);
    });
  }
});

test.describe("the published site with the second count address set, counting page views too", () => {
  test.use({ site: "views" });

  // The second address is one for all the card searches, so the view's name
  // begins with this site's own.
  const VIEW = ["POST", VIEWS, { p: `${NAME}-view-list`, e: "true", b: "153" }];
  const LOAD = [["POST", VISITS, { p: "/", b: "153" }], VIEW];

  test("a page load sends the visit to the first address and its view to the second under this site's name, and every load sends its view", async ({ page, context }) => {
    const asked = new Set();
    page.on("request", (request) => asked.add(new URL(request.url()).origin));
    await open(page, site.addressWith(WORD), { referer: `https://forum.example/${WORD}` });
    const first = [["POST", VISITS, { p: "/", r: "https://forum.example", b: "153" }], VIEW];
    await expectCounted(page, first);
    expect(context.counted[1]).toMatchObject({ method: "POST", url: `${VIEWS}?p=${NAME}-view-list&e=true&b=153`, body: null });
    expect(new URL(context.counted[1].url).searchParams.get("p").startsWith(`${NAME}-view-`)).toBe(true);
    // The visit went to the visits host, the view to the views host, and
    // nothing to any other.
    const hosts = [VISITS, VIEWS].map((address) => new URL(address).host);
    expect(hosts[0]).not.toBe(hosts[1]);
    expect(context.counted.map(({ url }) => new URL(url).host)).toEqual(hosts);
    expect([...asked].sort()).toEqual([LIVE, VISITS, VIEWS].map((address) => new URL(address).origin).sort());
    await page.reload();
    await expect(searchBox(page)).toBeVisible();
    await pageAtRest(page);
    await expectCounted(page, [...first, ...first]);
    for (const request of context.counted) {
      expect(wholeOf(request)).not.toContain(WORD);
      expect([request.headers.cookie, request.headers.referer]).toEqual([undefined, undefined]);
      // No request carries `ns`: the counter does not know it.
      expect([...new URL(request.url).searchParams.keys()]).not.toContain("ns");
    }
    expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
    expect(context.elsewhere).toEqual([]);
    expectHealthyPage(page);
  });

  test("the footer's line is the same one, with its link, and the question says nothing of the count", async ({ page }) => {
    await open(page, `./?${site.short}`);
    await expectCounted(page, LOAD);
    await expectOnlyTheLine(question(page, heading("views")));
    // The page view is named where the link leads, not on the page.
    await expect(countLine(page, SAID.views)).toHaveText(withLink(SAID.views));
    await expect(countLine(page, SAID.views).getByRole("link")).toHaveAttribute("href", README_PART);
    await expect(page.getByText(/page view/i)).toHaveCount(0);
  });
});

// Where nothing is counted the page is what it was before there was a count:
// it asks no other host for anything and says nothing of a count.
async function expectAsBefore(page, context) {
  const bar = question(page, OLD_HEADING);
  await expectOnlyTheLine(bar);
  await expect(footer(page)).toBeVisible();
  const lines = await paragraphs(footer(page));
  expect(lines.filter((line) => /counted|GoatCounter/.test(line))).toEqual([]);
  expect(afterNotice(lines)).toEqual(KEPT);
  await expect(page.getByText(/GoatCounter|no cookies|without cookies|What is counted/)).toHaveCount(0);
  // Through a visit: a search, a filter, an answer.
  await chips(page).first().click();
  await bar.getByRole("button", { name: "Decline" }).click();
  await expect(bar).toHaveCount(0);
  await runLaterTimers(page);
  expect(context.counted).toEqual([]);
  expect(context.elsewhere).toEqual([]);
  expect(await keptInBrowser(page)).toEqual({ ...NOTHING_KEPT, localStorage: [KEY] });
}

test.describe("the published site without a count address", () => {
  test.use({ site: "no address" });

  test("nothing is counted, and the page says nothing of a count", async ({ page, context }) => {
    const asked = new Set();
    page.on("request", (request) => asked.add(new URL(request.url()).origin));
    await open(page, `./?${site.short}`);
    await expectAsBefore(page, context);
    expect([...asked]).toEqual([new URL(LIVE).origin]);
    expectHealthyPage(page);
  });
});

test.describe("a local build, as every other test of the suite has it", () => {
  test("nothing is counted, and the page says nothing of a count", async ({ page, context, baseURL }) => {
    const asked = new Set();
    page.on("request", (request) => asked.add(new URL(request.url()).origin));
    await open(page, `./?${site.short}`);
    await expectAsBefore(page, context);
    expect([...asked]).toEqual([new URL(baseURL).origin]);
    expectHealthyPage(page);
  });

  for (const address of [`https://someone.github.io/${NAME}/`, `https://navarog.github.io.example/${NAME}/`, `https://www.navarog.github.io/${NAME}/`]) {
    test(`a copy of the build under ${new URL(address).hostname} counts nothing and says nothing of a count`, async ({ page, context }) => {
      // The build with both count addresses in its page, under a host name
      // that is not the published site's; the counter's stand-in is
      // listening.
      await serveBuildAt(context, address, "views");
      await standInForCounter(context);
      await open(page, `${address}?${site.short}`);
      expect(await page.locator('meta[name="count-visits"]').getAttribute("content")).toBe(VISITS);
      expect(await page.locator('meta[name="count-views"]').getAttribute("content")).toBe(VIEWS);
      await expectAsBefore(page, context);
    });
  }

  test("a browser of this suite stops every request to another host before it leaves", async ({ page, context }) => {
    await open(page);
    const failed = [];
    page.on("requestfailed", (request) => failed.push([request.url(), request.failure().errorText]));
    const elsewhere = ["https://other-host.example/a-page", VISITS, VIEWS];
    for (const address of elsewhere) await page.evaluate((url) => fetch(url, { mode: "no-cors" }).catch(() => {}), address);
    await expect.poll(() => failed).toEqual(elsewhere.map((address) => [address, expect.stringContaining("net::ERR_BLOCKED_BY_CLIENT")]));
    expect(context.elsewhere).toEqual(elsewhere);
    expect(context.counted).toEqual([]);
  });
});
