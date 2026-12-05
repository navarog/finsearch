// The view (search, filters, sorting) is kept in the address bar: a reload
// keeps it, a copied link shows the same list, and Back and Forward step
// through the changes. Google Analytics is told nothing of it. Runs at
// 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, ANALYTICS, openFilters, pageAtRest, runLaterTimers } from "./fixtures.mjs";

const SITE = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;
const ID = readFileSync(new URL("../src/App.js", import.meta.url), "utf8").match(/measurementId="(G-[A-Z0-9]+)"/)[1];
const TAG = `https://www.googletagmanager.com/gtag/js?id=${ID}`;

const cards = (page) => page.locator(".cards-container .card");
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });
// The counters at the top choose the decks in the list: main cards, starters,
// and the forage fish printed on the ocean mat. The first click on one shows
// its deck alone, a click on another adds that one.
const groupCounter = (page, alt) =>
  page.locator(".search-count").filter({ has: page.getByAltText(alt, { exact: true }) });
const forageCounter = (page) => page.locator(".search-count.forage-count");
const filterGroup = (page, label) => page.getByRole("group", { name: new RegExp(`^${label}`) });
const chip = (page, group, name) =>
  filterGroup(page, group).getByRole("button", { name: new RegExp(`^${name} \\(`) });
const sortButton = (page, name) => filterGroup(page, "Sort by").getByRole("button", { name, exact: true });
const sisterLinks = (page) => page.locator(".site-links a");
const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
// The address and the list follow a click, a reload or Back a moment later,
// so the checks after an action wait for them (expect.poll) instead of
// reading them once.
const expectParams = (page, expected) => expect.poll(() => params(page), { message: "the address" }).toEqual(expected);
const expectSearch = (page, expected) => expect.poll(() => new URL(page.url()).search, { message: "the address" }).toBe(expected);

// What is on screen, in order: the names of the first 30 fish.
const listNow = (page) => cards(page).locator(".title").evaluateAll((titles) => titles.map((title) => title.innerText));
const shownList = async (page) => {
  await expect(cards(page).first()).toBeVisible();
  return listNow(page);
};
const expectList = (page, expected) =>
  expect.poll(() => listNow(page), { message: "the list on screen" }).toEqual(expected);

// A browser of its own for a second visitor, who opens an address of the
// page's. It has none of the fixtures' routes, so it is cut off here as
// theirs are: every request to a host that is not this build's own address
// is stopped before it leaves, Google's and the counter's among them. (On
// this machine's address nothing is counted anyway: e2e/count.spec.mjs.)
async function freshBrowser(browser, page) {
  const own = new URL(page.url()).origin;
  const fresh = await browser.newContext({ viewport: page.viewportSize() });
  await fresh.route(ANALYTICS, (route) => route.abort());
  await fresh.route((url) => url.origin !== own, (route) => route.abort("blockedbyclient"));
  return fresh;
}

test.describe("changing the view on the page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("about:blank");
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
  });

  test("the plain address stays plain", async ({ page }) => {
    await pageAtRest(page);
    expect(new URL(page.url()).search).toBe("");
    expectHealthyPage(page);
  });

  test("a filtered and sorted view survives a reload", async ({ page }) => {
    await groupCounter(page, "Cards").click();
    await openFilters(page);
    await chip(page, "Zone", "Sunlight").click();
    await chip(page, "Zone", "Midnight").click();
    await sortButton(page, "Points").click();
    await page.getByRole("button", { name: "Sort order: ascending" }).click();
    const view = { deck: "main", zone: "twilight", sort: "points", order: "desc" };
    await expectParams(page, view);
    await expect(groupCounter(page, "Cards")).toHaveText("98");
    const before = await shownList(page);
    await pageAtRest(page);
    await page.reload();
    await expect(cards(page).first()).toBeVisible();
    await expectParams(page, view);
    await expectList(page, before);
    await expect(groupCounter(page, "Starters")).toHaveClass(/\bout\b/);
    await openFilters(page);
    await expect(chip(page, "Zone", "Twilight")).toHaveAttribute("aria-pressed", "true");
    await expect(chip(page, "Zone", "Sunlight")).toHaveAttribute("aria-pressed", "false");
    await expect(sortButton(page, "Points")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Sort order: descending" })).toBeVisible();
    expectHealthyPage(page);
  });

  test("a copied address opens the same list in a fresh browser", async ({ page, browser }) => {
    await searchBox(page).fill("shark");
    await groupCounter(page, "Cards").click();
    await openFilters(page);
    await chip(page, "Zone", "Sunlight").click();
    await chip(page, "Zone", "Midnight").click();
    await expectParams(page, { find: "shark", deck: "main", zone: "twilight" });
    await expect(groupCounter(page, "Cards")).toHaveText("26");
    const before = await shownList(page);
    expect(before).toHaveLength(26);
    const copied = page.url();

    const fresh = await freshBrowser(browser, page);
    const other = await fresh.newPage();
    await other.goto(copied);
    await expectList(other, before);
    await expect(searchBox(other)).toHaveValue("shark");
    await expect(groupCounter(other, "Starters")).toHaveClass(/\bout\b/);
    await expect(other).toHaveURL(copied);
    await fresh.close();
    expectHealthyPage(page);
  });

  test("Back undoes the last filter and Forward redoes it", async ({ page }) => {
    const full = await shownList(page);
    await groupCounter(page, "Starters").click();
    await expect(cards(page)).toHaveCount(15);
    const startersOnly = await shownList(page);
    await openFilters(page);
    await sortButton(page, "Name").click();
    await expectParams(page, { deck: "starter", sort: "name" });

    await page.goBack();
    await expectParams(page, { deck: "starter" });
    await expect(sortButton(page, "Number")).toHaveAttribute("aria-pressed", "true");
    await expectList(page, startersOnly);

    await page.goBack();
    await expectParams(page, {});
    await expect(groupCounter(page, "Cards")).not.toHaveClass(/\bout\b/);
    await expectList(page, full);

    await page.goForward();
    await expectParams(page, { deck: "starter" });
    await expectList(page, startersOnly);

    await page.goForward();
    await expectParams(page, { deck: "starter", sort: "name" });
    await expect(sortButton(page, "Name")).toHaveAttribute("aria-pressed", "true");
    expectHealthyPage(page);
  });

  test("a filter is a Back step, typing is not", async ({ page }) => {
    const site = page.url();
    await groupCounter(page, "Cards").click();
    await expectParams(page, { deck: "main" });
    await searchBox(page).pressSequentially("shark");
    await expectParams(page, { find: "shark", deck: "main" });
    await expect(groupCounter(page, "Cards")).toHaveText("37");
    // Back undoes the filter, and the search that was typed over its entry.
    await page.goBack();
    await expect(page).toHaveURL(site);
    await expect(searchBox(page)).toHaveValue("");
    await expect(groupCounter(page, "Starters")).not.toHaveClass(/\bout\b/);
    await expect(cards(page)).toHaveCount(30);
    // A search alone adds no step: Back from it leaves the site.
    await searchBox(page).pressSequentially("eel");
    await expectParams(page, { find: "eel" });
    await page.goBack();
    await expect(page).toHaveURL("about:blank");
  });
});

// A browser can refuse to change the address when it has been changed too
// often in a short time. Safari throws an error. Chrome drops the change
// without one (not in these tests by itself: Playwright starts Chromium with
// that limit switched off). Both are played here: while `window.refuseHistory`
// is set, the browser's two methods throw, or do nothing.
const REFUSALS = ["throws", "drops"];
const refusing = (page, how) =>
  page.addInitScript((how) => {
    for (const name of ["pushState", "replaceState"]) {
      const original = History.prototype[name];
      History.prototype[name] = function (...args) {
        if (!window.refuseHistory) return original.apply(this, args);
        if (how === "throws") throw new DOMException(`Attempt to use history.${name}() too often`, "SecurityError");
      };
    }
  }, how);

for (const how of REFUSALS) {
  test(`the page works on while the browser refuses to change the address (${how})`, async ({ page }) => {
    await refusing(page, how);
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await page.evaluate(() => (window.refuseHistory = true));
    await groupCounter(page, "Cards").click();
    await searchBox(page).pressSequentially("anglerfish");
    await expect(searchBox(page)).toHaveValue("anglerfish");
    await expect(groupCounter(page, "Starters")).toHaveClass(/\bout\b/);
    await expect(cards(page)).toHaveCount(3);
    await expect(cards(page).first()).toContainText("Abyssal Anglerfish");
    expect(params(page)).toEqual({});
    // Once the browser allows it again the address catches up by itself.
    await page.evaluate(() => (window.refuseHistory = false));
    await expectParams(page, { find: "anglerfish", deck: "main" });
    // What was refused arrives as one step.
    await page.goBack();
    await expectParams(page, {});
    await expect(searchBox(page)).toHaveValue("");
    await expect(groupCounter(page, "Starters")).not.toHaveClass(/\bout\b/);
    expectHealthyPage(page);
  });
}

// These open an address of their own.
test("Back from the first view leaves the site as before", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./?sort=name");
  await expect(cards(page).first()).toBeVisible();
  await expectParams(page, { sort: "name" });
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("Back from an address that was tidied leaves the site too", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./?zone=twilight&zone=midnight&sort=number&utm_source=bgg");
  await expectSearch(page, "?utm_source=bgg&zone=twilight");
  await expect(cards(page).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

// Every list the page has drawn: the three counters at the top and the
// number of entries on screen.
const recordLists = (page) =>
  page.addInitScript(() => {
    window.listsDrawn = [];
    new MutationObserver(() => {
      const shown = document.querySelectorAll(".cards-container .card").length;
      const counters = [...document.querySelectorAll(".search-count")].map((count) => parseInt(count.textContent, 10)).join("/");
      const list = `${counters}, ${shown} on screen`;
      if (shown && window.listsDrawn.at(-1) !== list) window.listsDrawn.push(list);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });

test("a link to a filtered view shows that list from the start, never the full one", async ({ page }) => {
  await recordLists(page);
  await page.goto("./?find=shark&zone=twilight");
  await expect(searchBox(page)).toHaveValue("shark");
  await expect(groupCounter(page, "Cards")).toHaveText("26");
  await pageAtRest(page);
  expect(await page.evaluate(() => window.listsDrawn)).toEqual(["26/0/0, 26 on screen"]);
  expectHealthyPage(page);
});

test("parameters that are not the view's stay in the address as they came", async ({ page }) => {
  await page.goto("./?utm_source=bgg&utm_medium=forum&zone=twilight");
  await expect(groupCounter(page, "Cards")).toHaveText("98");
  await pageAtRest(page);
  expect(new URL(page.url()).search).toBe("?utm_source=bgg&utm_medium=forum&zone=twilight");
  // A change of view goes behind them, and Back keeps them too.
  await groupCounter(page, "Cards").click();
  await expectSearch(page, "?utm_source=bgg&utm_medium=forum&deck=main&zone=twilight");
  await page.goBack();
  await expectSearch(page, "?utm_source=bgg&utm_medium=forum&zone=twilight");
  await expect(groupCounter(page, "Starters")).not.toHaveClass(/\bout\b/);
  // Back to the full list: they are all that is left.
  await openFilters(page);
  await page.getByRole("button", { name: "Reset filters and sorting" }).click();
  await expectSearch(page, "?utm_source=bgg&utm_medium=forum");
  await expect(groupCounter(page, "Cards")).toHaveText("200");
  expectHealthyPage(page);
});

test("a broken address keeps the parameters of others, letter for letter", async ({ page }) => {
  await page.goto("./?sort=sideways&b=%7e+x&order=up&a&utm_source=bgg&find=");
  await expect(cards(page)).toHaveCount(30);
  await expect(groupCounter(page, "Cards")).toHaveText("200");
  await expectSearch(page, "?b=%7e+x&a&utm_source=bgg");
  expectHealthyPage(page);
});

test("a fragment in the address stays through every change of the view", async ({ page }) => {
  const end = () => new URL(page.url()).search + new URL(page.url()).hash;
  // An old link: the name of the search text is put right, the fragment stays.
  await page.goto("./?q=shark#top");
  await expect(searchBox(page)).toHaveValue("shark");
  await expect.poll(end).toBe("?find=shark#top");
  await groupCounter(page, "Cards").click();
  await expect.poll(end).toBe("?find=shark&deck=main#top");
  await forageCounter(page).click();
  await expect.poll(end).toBe("?find=shark&deck=main%2Cforage#top");
  await page.goBack();
  await expect.poll(end).toBe("?find=shark&deck=main#top");
  await expect(forageCounter(page)).toHaveClass(/\bout\b/);
  await page.goBack();
  await expect.poll(end).toBe("?find=shark#top");
  await expect(groupCounter(page, "Starters")).not.toHaveClass(/\bout\b/);
  expectHealthyPage(page);
});

// Until this site named the search text `find`, it was `q`, and links with
// it have been shared.
test.describe("an old link, with q for the search text", () => {
  test("opens the same list, and the address says find", async ({ page, browser }) => {
    await page.goto("about:blank");
    await page.goto("./?q=shark&zone=twilight&sort=points&order=desc");
    await expect(searchBox(page)).toHaveValue("shark");
    await expect(groupCounter(page, "Cards")).toHaveText("26");
    await expectSearch(page, "?find=shark&zone=twilight&sort=points&order=desc");
    const fromOldLink = await shownList(page);

    // The same list as the link the site writes now.
    const fresh = await freshBrowser(browser, page);
    const other = await fresh.newPage();
    await other.goto(page.url());
    await expectList(other, fromOldLink);
    await fresh.close();

    // The address was put right in place: Back leaves the site.
    await page.goBack();
    await expect(page).toHaveURL("about:blank");
  });

  test("shows the analytics question with the first list, like any other link", async ({ page }) => {
    // The address is put right before anything is drawn, so the question
    // does not have to wait for it and push the cards down a moment later.
    await page.addInitScript((entries) => {
      window.drawn = [];
      new MutationObserver(() => {
        if (!document.querySelector(entries)) return;
        const now = document.querySelector(".consent-banner") ? "the list and the question" : "the list alone";
        if (window.drawn.at(-1) !== now) window.drawn.push(now);
      }).observe(document, { childList: true, subtree: true });
    }, ".cards-container .card");
    await page.goto("./?q=shark&zone=twilight");
    await expect(page.getByRole("region", { name: "May we count your visit?" })).toBeVisible();
    await pageAtRest(page);
    expect(await page.evaluate(() => window.drawn)).toEqual(["the list and the question"]);
    expectHealthyPage(page);
  });

  test("a new search is written with find, and q does not come back", async ({ page }) => {
    await page.goto("./?q=shark");
    await expect(searchBox(page)).toHaveValue("shark");
    await expectParams(page, { find: "shark" });
    await searchBox(page).fill("eel");
    await expectParams(page, { find: "eel" });
    await groupCounter(page, "Cards").click();
    await expectParams(page, { find: "eel", deck: "main" });
    await pageAtRest(page);
    await page.reload();
    await expect(searchBox(page)).toHaveValue("eel");
    await expectParams(page, { find: "eel", deck: "main" });
    expectHealthyPage(page);
  });

  test("with both names in the address, find is the search and q is dropped", async ({ page }) => {
    await page.goto("./?q=shark&find=anglerfish&utm_source=bgg");
    await expect(searchBox(page)).toHaveValue("anglerfish");
    await expect(cards(page)).toHaveCount(4);
    await expectSearch(page, "?utm_source=bgg&find=anglerfish");
    expectHealthyPage(page);
  });
});

// The second visitor's browser is made by hand (freshBrowser above), so the
// fixtures do not stand between it and other hosts. It is cut off all the
// same.
test("the second visitor's browser stops every request to another host before it leaves", async ({ page, browser }) => {
  await page.goto("./");
  const fresh = await freshBrowser(browser, page);
  const other = await fresh.newPage();
  const failed = [];
  other.on("requestfailed", (request) => failed.push([request.url(), request.failure().errorText]));
  await other.goto(page.url());
  await expect(searchBox(other)).toBeVisible();
  // Hosts that do not exist, so nothing could arrive anywhere if this failed.
  const elsewhere = ["https://other-host.example/a-page", "https://counter.example/count?p=%2F"];
  for (const address of elsewhere) await other.evaluate((url) => fetch(url, { mode: "no-cors" }).catch(() => {}), address);
  // Stopped by the route, not by a network that could not be reached.
  await expect.poll(() => failed).toEqual(elsewhere.map((address) => [address, expect.stringContaining("net::ERR_BLOCKED_BY_CLIENT")]));
  await fresh.close();
});

// What Google Analytics is told. The site has one page; before the view was
// kept in the address the tag was told that page's address once per visit,
// and it must stay that way.
test.describe("Google Analytics and the view", () => {
  const PLAIN = (page) => {
    const { protocol, hostname, pathname } = new URL(page.url());
    return `${protocol}//${hostname}${pathname}`;
  };
  const configured = (page) =>
    page.evaluate(() => window.dataLayer.map((args) => [...args]).filter((args) => args[0] === "config"));
  const accept = (page) => page.getByRole("region", { name: "May we count your visit?" }).getByRole("button", { name: "Accept" });
  // The visitor accepted on an earlier visit, so the tag starts with the page.
  const acceptedEarlier = (page) =>
    page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      `${SITE}.analytics-choice`,
      JSON.stringify({ choice: "granted", date: new Date().toISOString() }),
    ]);
  // What the browser reports when it shows a page again from its
  // back/forward cache. Played: Playwright's Chromium keeps no page there.
  const comeBack = (page) =>
    page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));

  test("after Accept on a filtered view the site asks for the tag and names the plain address", async ({ page, context }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await searchBox(page).fill("shark");
    await groupCounter(page, "Cards").click();
    await expectParams(page, { find: "shark", deck: "main" });

    const asked = page.waitForRequest(TAG);
    await accept(page).click();
    const request = await asked;
    // The request for the tag carries the id and nothing else, and the
    // browser names only the site as its referrer.
    expect(request.url()).toBe(TAG);
    expect(request.headers().referer).toBe(`${new URL(page.url()).origin}/`);
    expect(await configured(page)).toEqual([["config", ID, { page_location: PLAIN(page) }]]);

    // The same on a later visit to a link, with the answer stored. A
    // parameter that is not the view's is passed on as before.
    await pageAtRest(page);
    const again = page.waitForRequest(TAG);
    await page.goto("./?utm_source=bgg&find=shark&zone=twilight&sort=name");
    await again;
    await expect(searchBox(page)).toHaveValue("shark");
    expect(await configured(page)).toEqual([["config", ID, { page_location: `${PLAIN(page)}?utm_source=bgg` }]]);
    expect(context.analyticsBlocked).toEqual([TAG, TAG]);
  });

  // In place of Google's tag, which a test must not load: a script that
  // reports every address it is given or shown, the ways Google's tag for
  // this site was seen to learn of one (its code as served on the morning
  // of 4 Dec 2026, with Enhanced measurement on in the Analytics property).
  // - It takes the address given with "config" for its hits, and reads the
  //   address bar when it was given none.
  // - When it starts it looks in the address bar, whatever it was given, for
  //   the names Google's "Site search" reads, and reports what it finds as a
  //   search.
  // - It wraps history.pushState and history.replaceState and listens for
  //   popstate and hashchange, and reports each as a page view of the
  //   address bar.
  // - It reports a page shown again from the back/forward cache as a page
  //   view of the address bar.
  // - It reports every click.
  // Its hits go to Google's address for hits and are answered here.
  const STAND_IN = `(() => {
    let told = null;
    let count = 0;
    const hit = (event, address, term) =>
      fetch("https://www.google-analytics.com/g/collect?n=" + ++count + "&en=" + event + "&dl=" + encodeURIComponent(address) + (term === undefined ? "" : "&ep.search_term=" + encodeURIComponent(term)), { method: "POST", mode: "no-cors", keepalive: true }).catch(() => {});
    const run = (args) => {
      if (args[0] !== "config") return;
      told = (args[2] && args[2].page_location) || null;
      hit("page_view", told || location.href);
    };
    [...window.dataLayer].forEach(run);
    const push = window.dataLayer.push;
    window.dataLayer.push = function (...list) {
      list.forEach(run);
      return push.apply(this, list);
    };
    const inAddressBar = new URLSearchParams(location.search);
    const name = ["q", "s", "search", "query", "keyword"].find((name) => inAddressBar.has(name));
    if (name) hit("view_search_results", told || location.href, inAddressBar.get(name));
    for (const name of ["pushState", "replaceState"]) {
      const original = history[name];
      history[name] = function (...args) {
        const result = original.apply(this, args);
        hit("page_view", location.href);
        return result;
      };
    }
    for (const name of ["popstate", "hashchange"]) addEventListener(name, () => hit("page_view", location.href));
    addEventListener("pageshow", (event) => event.persisted && hit("page_view", location.href));
    addEventListener("click", () => hit("click", told || location.href), true);
  })();`;

  // Answers every request to an analytics host here, with the stand-in for
  // the tag, and keeps them all.
  async function standIn(page) {
    const tag = { sent: [], loads: 0 };
    await page.route(ANALYTICS, (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const isTag = url.pathname === "/gtag/js";
      if (isTag) tag.loads++;
      const term = url.searchParams.get("ep.search_term");
      tag.sent.push({
        url: request.url(),
        referer: request.headers().referer,
        load: tag.loads,
        n: Number(url.searchParams.get("n")),
        hit: url.searchParams.has("en") && [url.searchParams.get("en"), url.searchParams.get("dl"), ...(term === null ? [] : [term])],
      });
      if (isTag) return route.fulfill({ contentType: "text/javascript", body: STAND_IN });
      return route.fulfill({ status: 204, body: "" });
    });
    // The hits of this page load (the stand-in numbers them), once hit
    // number `last` has arrived and none before it is missing.
    tag.hitsUpTo = async (last) => {
      const hits = () => tag.sent.filter((request) => request.hit && request.load === tag.loads).sort((a, b) => a.n - b.n);
      await expect.poll(() => hits().map((request) => request.n), { message: "hits" }).toEqual(Array.from({ length: last }, (_, i) => i + 1));
      return hits().map((request) => request.hit);
    };
    return tag;
  }

  test("a tag that reports every address it can see is told nothing of the view", async ({ page }) => {
    const tag = await standIn(page);
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await groupCounter(page, "Cards").click();
    await searchBox(page).pressSequentially("shark");
    await expectParams(page, { find: "shark", deck: "main" });
    // The address the site gives the tag, and the address bar without the view.
    const plain = PLAIN(page);
    const bare = new URL("./", page.url()).href;

    // Accepted on a view with a search and a filter: one page view, of the
    // plain address, and no search.
    await accept(page).click();
    expect(await tag.hitsUpTo(1)).toEqual([["page_view", plain]]);

    // A filter changes the address, and the tag hears of no page view.
    await forageCounter(page).click();
    await expectParams(page, { find: "shark", deck: "main,forage" });
    // The page is shown again from the back/forward cache: the tag reports
    // the address bar, which is without the view for that moment and holds
    // it again right after.
    await comeBack(page);
    expect(await tag.hitsUpTo(3)).toEqual([["page_view", plain], ["click", plain], ["page_view", bare]]);
    await expectParams(page, { find: "shark", deck: "main,forage" });
    // Back and Forward go the same steps as without it, and the tag hears
    // of none; what it reports otherwise has the plain address.
    await page.goBack();
    await expectParams(page, { find: "shark", deck: "main" });
    await page.goBack();
    await expectParams(page, {});
    await page.goForward();
    await expectParams(page, { find: "shark", deck: "main" });
    await page.locator(".site-note span").first().click();
    expect(await tag.hitsUpTo(4)).toEqual([["page_view", plain], ["click", plain], ["page_view", bare], ["click", plain]]);

    // A reload of the address with the search and the filter, the answer
    // stored: again one page view of the plain address, and no search.
    await pageAtRest(page);
    await page.reload();
    await expect(searchBox(page)).toHaveValue("shark");
    await expectParams(page, { find: "shark", deck: "main" });
    await expect.poll(() => tag.loads, { message: "requests for the tag" }).toBe(2);
    expect(await tag.hitsUpTo(1)).toEqual([["page_view", plain]]);

    // An old link, the answer stored: the address says `find` before the
    // tag starts, so it finds no search there either.
    await pageAtRest(page);
    await page.goto("./?q=shark&zone=twilight");
    await expect(searchBox(page)).toHaveValue("shark");
    await expect.poll(() => tag.loads, { message: "requests for the tag" }).toBe(3);
    expect(await tag.hitsUpTo(1)).toEqual([["page_view", plain]]);
    expect(new URL(page.url()).search).toBe("?find=shark&zone=twilight");

    // Nothing the browser sent to an analytics host, in its address or as
    // its referrer, holds a word of the view.
    expect(tag.sent).toHaveLength(9);
    for (const request of tag.sent) {
      expect(decodeURIComponent(request.url)).not.toMatch(/shark|find|deck|forage|zone|twilight/);
      expect(request.referer).toBe(`${new URL(page.url()).origin}/`);
    }

    // The stand-in does report what it is shown. A change of the address
    // through the method it wrapped:
    await page.evaluate(() => window.history.pushState(null, "", "?seen=yes"));
    expect(await tag.hitsUpTo(2)).toEqual([["page_view", plain], ["page_view", page.url()]]);
    expect(page.url()).toContain("?seen=yes");
    // And a search in the address bar. `query` is one of the names Google's
    // tag reads and is not a parameter of this site's view: the list is the
    // full one, the parameter stays, and the tag reports it as it did
    // before the view was kept in the address.
    await pageAtRest(page);
    await page.goto("./?query=shark");
    await expect(cards(page)).toHaveCount(30);
    await expect(searchBox(page)).toHaveValue("");
    await expect.poll(() => tag.loads, { message: "requests for the tag" }).toBe(4);
    expect(await tag.hitsUpTo(2)).toEqual([["page_view", `${plain}?query=shark`], ["view_search_results", `${plain}?query=shark`, "shark"]]);
    expect(new URL(page.url()).search).toBe("?query=shark");
    expect(page.problems.consoleErrors).toEqual([]);
    expect(page.problems.ownFailures).toEqual([]);
  });

  for (const how of REFUSALS) {
    test(`while the browser refuses to put an old link right, the tag is not asked for (${how})`, async ({ page }) => {
      await refusing(page, how);
      await page.addInitScript(() => (window.refuseHistory = true));
      await acceptedEarlier(page);
      const tag = await standIn(page);
      // The page's timers are Playwright's, so the next ten seconds of
      // them can be run at once.
      await page.clock.install();
      await page.goto("./?q=shark&zone=twilight");
      // The list is the link's, and the address still names the search `q`.
      await expect(searchBox(page)).toHaveValue("shark");
      await expect(groupCounter(page, "Cards")).toHaveText("26");
      await runLaterTimers(page);
      expect(params(page)).toEqual({ q: "shark", zone: "twilight" });
      expect(tag.sent).toEqual([]);
      expect(await page.evaluate(() => typeof window.gtag)).toBe("undefined");
      // Once the browser allows it the address says `find`, and only then
      // is the tag asked for. It finds no search.
      await page.evaluate(() => (window.refuseHistory = false));
      await page.clock.runFor(1000);
      await expectParams(page, { find: "shark", zone: "twilight" });
      await expect.poll(() => tag.loads, { message: "requests for the tag" }).toBe(1);
      expect(await tag.hitsUpTo(1)).toEqual([["page_view", PLAIN(page)]]);
      expect(page.problems.consoleErrors).toEqual([]);
    });

    test(`a page shown again while the browser refuses to change the address is kept from the tag (${how})`, async ({ page }) => {
      await refusing(page, how);
      const tag = await standIn(page);
      await page.goto("./?zone=twilight");
      await expect(cards(page).first()).toBeVisible();
      const plain = PLAIN(page);
      await accept(page).click();
      expect(await tag.hitsUpTo(1)).toEqual([["page_view", plain]]);
      // The address cannot be shown without the view, so the tag is not
      // shown the event: its next hit is the click after it.
      await page.evaluate(() => (window.refuseHistory = true));
      await comeBack(page);
      await page.locator(".site-note span").first().click();
      expect(await tag.hitsUpTo(2)).toEqual([["page_view", plain], ["click", plain]]);
      expect(params(page)).toEqual({ zone: "twilight" });
      expect(page.problems.consoleErrors).toEqual([]);
    });
  }

  test("a link to a sister site names only the site as referrer while the address holds a view", async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    // On the plain address the links are as they were: no policy of their
    // own, so a sister site on the same origin is told this page's address.
    expect(await sisterLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute("referrerpolicy")))).toEqual([null, null, null]);

    await searchBox(page).fill("anglerfish");
    await expectParams(page, { find: "anglerfish" });
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // Four results, so the footer with its own links is on screen too.
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(await sisterLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute("referrerpolicy")))).toEqual(Array(6).fill("origin"));

    // What the browser then sends: the first link is pointed at a file of
    // this build, which is on the same origin as the sister sites are on
    // the live one.
    const origin = new URL(page.url()).origin;
    const target = new URL("robots.txt", page.url()).href;
    await pageAtRest(page);
    await sisterLinks(page).first().evaluate((link, href) => (link.href = href), target);
    const followed = page.waitForRequest(target);
    await sisterLinks(page).first().click();
    expect((await followed).headers().referer).toBe(`${origin}/`);
  });

  test("the links name only the site for as long as the address holds a view, also one the visitor has left", async ({ page }) => {
    await refusing(page, "drops");
    await page.goto("./?deck=main,starter");
    await expect(cards(page).first()).toBeVisible();
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // The visitor switches the forage fish back on, and the browser will
    // not change the address: the list is the full one, the address still
    // names the view.
    await page.evaluate(() => (window.refuseHistory = true));
    await forageCounter(page).click();
    await expect(forageCounter(page)).not.toHaveClass(/\bout\b/);
    expect(params(page)).toEqual({ deck: "main,starter" });
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // The address follows, and the links are as on the plain address.
    await page.evaluate(() => (window.refuseHistory = false));
    await expectParams(page, {});
    await expect(sisterLinks(page).first()).not.toHaveAttribute("referrerpolicy");
    expectHealthyPage(page);
  });

  test("the links name only the site by the time the address is given a view, not a moment after", async ({ page }) => {
    // What the links say at the moment the site changes the address.
    await page.addInitScript(() => {
      window.linksWhenWritten = [];
      for (const name of ["pushState", "replaceState"]) {
        const original = History.prototype[name];
        History.prototype[name] = function (...args) {
          window.linksWhenWritten.push(
            [...document.querySelectorAll(".site-links a")].map((link) => link.getAttribute("referrerpolicy"))
          );
          return original.apply(this, args);
        };
      }
    });
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await groupCounter(page, "Starters").click();
    await expectParams(page, { deck: "starter" });
    expect(await page.evaluate(() => window.linksWhenWritten)).toEqual([["origin", "origin", "origin"]]);
    expectHealthyPage(page);
  });

  test("on the plain address a link to a sister site names the page, as before", async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    const target = new URL("robots.txt", page.url()).href;
    await pageAtRest(page);
    const here = page.url();
    await sisterLinks(page).first().evaluate((link, href) => (link.href = href), target);
    const followed = page.waitForRequest(target);
    await sisterLinks(page).first().click();
    expect((await followed).headers().referer).toBe(here);
  });
});
