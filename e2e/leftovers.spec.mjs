// What the time with Google Analytics left in a visitor's browser, and what
// one page load does with it (src/leftovers/leftovers.mjs). Until 12
// December 2026 the page asked whether Google Analytics may count the
// visit: the answer was kept in localStorage, and after a yes Google's tag
// kept cookies for the host. Held here, for a visitor who comes back:
//
// - the answer is gone after one page load, whatever it holds: a yes, a no,
//   one older than the 180 days it used to last, and one that is no JSON;
// - Google's cookies are gone from the host's path `/` after one page load:
//   `_ga`, this site's `_ga_<id>` and a sister site's, `_gid` and one whose
//   name begins with `_gat`, written with a domain or without; a cookie
//   that is not the tag's stays;
// - a language the visitor chose stands, and the page is shown in it; a
//   sister site's entries in the same localStorage stand;
// - no mark is kept that this was done: the second page load writes nothing
//   and removes nothing, and a first visit neither.
//
// The build is shown as the published site, whose host the cookies were
// kept for; once on the local build as well. Runs at 1280x800 and 390x844.
// The same file in wyrmsearch, finsearch and expeditions
// (test/count-pins.test.mjs pins it).
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest, runLaterTimers, LIVE } from "./fixtures.mjs";
import { LANGUAGE, expectNothingAsks } from "./kept.mjs";
import ships from "./languages.site.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const NAME = JSON.parse(read("package.json")).name;
const SISTER = JSON.parse(read("src/footer/sites.json")).find((other) => other.id !== NAME && other.id !== "wingsearch").id;
const ANSWER = `${NAME}.analytics-choice`;
const CODE = ships.languages[0]?.code;
const DAY = 24 * 60 * 60 * 1000;

// What the answer can hold.
const ANSWERS = [
  ["a yes", () => JSON.stringify({ choice: "granted", date: new Date().toISOString() })],
  ["a no", () => JSON.stringify({ choice: "denied", date: new Date().toISOString() })],
  ["a yes older than 180 days", () => JSON.stringify({ choice: "granted", date: new Date(Date.now() - 400 * DAY).toISOString() })],
  ["something that is no JSON", () => "granted;{"],
];

// A sister site's entries in the same localStorage: that site's own.
const OF_THE_SISTER = { [`${SISTER}.analytics-choice`]: JSON.stringify({ choice: "granted", date: "2026-11-30T10:00:00.000Z" }), [`${SISTER}.language`]: "es" };

// Google's cookies as the tag kept them, by name, and how each is written
// here: for the host and what lies under it (`domain`), or for the host
// alone. The ids are made up.
const TAG_COOKIES = [
  { name: "_ga", domain: true },
  { name: "_ga_OWNID12345", domain: true },
  { name: "_ga_SISTERID99", domain: true },
  { name: "_gid", domain: false },
  { name: "_gat_UA_1234567_1", domain: true, secure: true },
  { name: "_gat", domain: false },
];
// Cookies that are not the tag's by the names above: they stay.
const OTHER_COOKIES = [
  { name: "another", domain: true },
  { name: "_gaexp", domain: false },
  { name: "_gac_UA-1234567-1", domain: true },
];

const searchBox = (page) => page.locator(".search-container input").first();
const stored = (page) => page.evaluate(() => ({ ...localStorage }));
const cookieNames = async (page) => (await page.context().cookies()).map((cookie) => cookie.name).sort();

async function open(page, address = "./") {
  await page.goto(address);
  await expect(searchBox(page)).toBeVisible();
  await pageAtRest(page);
  await runLaterTimers(page);
}

/** Writes `entries` into the site's localStorage, on a document of the site that is not the page. */
async function plantStorage(page, base, entries) {
  await page.goto(new URL("robots.txt", base).href);
  await page.evaluate((all) => Object.entries(all).forEach(([name, value]) => localStorage.setItem(name, value)), entries);
}

/** Puts `cookies` into the browser for the host of `base`, on the path `/`, for an hour. */
async function plantCookies(page, base, cookies) {
  const { hostname, origin } = new URL(base);
  const rest = { value: "GA1.1.1111111111.1700000000", expires: Math.round(Date.now() / 1000) + 3600 };
  await page.context().addCookies(
    cookies.map(({ name, domain, secure = false }) => (domain ? { name, domain: `.${hostname}`, path: "/", secure, ...rest } : { name, url: `${origin}/`, secure, ...rest }))
  );
}

/**
 * Every write to a store and to the cookies, from before the page's own
 * code runs: `window.written`, anew for each page load.
 */
const recordWrites = (page) =>
  page.addInitScript(() => {
    window.written = [];
    for (const name of ["setItem", "removeItem", "clear"]) {
      const original = Storage.prototype[name];
      Storage.prototype[name] = function (key, ...rest) {
        window.written.push(`${this === window.sessionStorage ? "sessionStorage" : "localStorage"}.${name} ${key ?? ""}`.trim());
        return original.call(this, key, ...rest);
      };
    }
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    Object.defineProperty(Document.prototype, "cookie", {
      configurable: true,
      get() {
        return cookie.get.call(this);
      },
      set(value) {
        window.written.push(`cookie ${String(value).split("=")[0]}`);
        cookie.set.call(this, value);
      },
    });
  });
const written = (page) => page.evaluate(() => window.written);

test.beforeEach(async ({ page }) => {
  // The page's timers are Playwright's, so runLaterTimers can run them ahead.
  await page.clock.install();
});

test.describe("the published site", () => {
  test.use({ site: "views" });

  for (const [what, value] of ANSWERS) {
    test(`an answer that holds ${what} is gone after one page load, and a sister site's entries and a kept language stand`, async ({ page }) => {
      const language = ships.switch ? { [LANGUAGE]: CODE } : {};
      await plantStorage(page, LIVE, { [ANSWER]: value(), ...OF_THE_SISTER, ...language });
      expect(Object.keys(await stored(page))).toContain(ANSWER);
      await open(page);
      expect(await stored(page)).toEqual({ ...OF_THE_SISTER, ...language });
      // The page is in the language the visitor chose, and asks nothing.
      await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${ships.switch ? CODE : "en"}$`, "i"));
      await expectNothingAsks(page, expect);
      expect(await page.evaluate(() => [Object.keys(sessionStorage), document.cookie])).toEqual([[], ""]);
      expectHealthyPage(page);
    });
  }

  test("Google's cookies are gone from the host's path / after one page load, a sister site's among them, and no other cookie is touched", async ({ page }) => {
    await plantCookies(page, LIVE, [...TAG_COOKIES, ...OTHER_COOKIES]);
    const others = OTHER_COOKIES.map(({ name }) => name).sort();
    expect(await cookieNames(page)).toEqual([...TAG_COOKIES.map(({ name }) => name), ...others].sort());
    await open(page);
    expect(await cookieNames(page)).toEqual(others);
    // As the page reads them, too.
    const read = await page.evaluate(() => document.cookie.split("; ").map((cookie) => cookie.split("=")[0]).sort());
    expect(read).toEqual(others);
    expect(await stored(page)).toEqual({});
    expectHealthyPage(page);
  });

  test("no mark is kept: the first page load removes what it finds, and the second writes nothing and removes nothing", async ({ page }) => {
    await recordWrites(page);
    const language = ships.switch ? { [LANGUAGE]: CODE } : {};
    await plantStorage(page, LIVE, { [ANSWER]: ANSWERS[0][1](), ...OF_THE_SISTER, ...language });
    await plantCookies(page, LIVE, [...TAG_COOKIES, ...OTHER_COOKIES]);
    await open(page);
    // The first load: the answer's entry once, and each of the tag's
    // cookies once for each form of its domain. Nothing else.
    const first = await written(page);
    expect(first.filter((entry) => !entry.startsWith("cookie "))).toEqual([`localStorage.removeItem ${ANSWER}`]);
    const removed = first.filter((entry) => entry.startsWith("cookie ")).map((entry) => entry.slice("cookie ".length));
    expect([...new Set(removed)].sort()).toEqual(TAG_COOKIES.map(({ name }) => name).sort());
    expect(removed.length).toBe(3 * TAG_COOKIES.length);
    const after = { stored: await stored(page), cookies: await cookieNames(page) };
    expect(after).toEqual({ stored: { ...OF_THE_SISTER, ...language }, cookies: OTHER_COOKIES.map(({ name }) => name).sort() });
    // The second load, and a third: nothing is written, nothing removed,
    // and what the browser holds is what it held.
    for (const load of ["second", "third"]) {
      await page.reload();
      await expect(searchBox(page)).toBeVisible();
      await pageAtRest(page);
      await runLaterTimers(page);
      expect(await written(page), `what the ${load} page load wrote`).toEqual([]);
      expect({ stored: await stored(page), cookies: await cookieNames(page) }).toEqual(after);
    }
    await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${ships.switch ? CODE : "en"}$`, "i"));
    expectHealthyPage(page);
  });

  test("a first visit, with nothing of that time in the browser, writes nothing and removes nothing", async ({ page }) => {
    await recordWrites(page);
    await open(page);
    expect(await written(page)).toEqual([]);
    expect({ stored: await stored(page), cookies: await cookieNames(page) }).toEqual({ stored: {}, cookies: [] });
    // Control: the record does hear a write.
    await page.evaluate(() => {
      localStorage.setItem("control", "1");
      localStorage.removeItem("control");
      document.cookie = "control=1; path=/";
      document.cookie = "control=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    });
    expect(await written(page)).toEqual(["localStorage.setItem control", "localStorage.removeItem control", "cookie control", "cookie control"]);
    expectHealthyPage(page);
  });

  test("a browser that lets the page read no store and no cookie shows the page all the same", async ({ page }) => {
    await page.addInitScript(() => {
      const refuse = () => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      };
      for (const name of ["getItem", "setItem", "removeItem"]) Storage.prototype[name] = refuse;
      Object.defineProperty(Document.prototype, "cookie", { configurable: true, get: refuse, set: refuse });
    });
    await open(page);
    await expect(page.locator(".cards-container > *").first()).toBeVisible();
    expectHealthyPage(page);
  });
});

test("on a local build the answer and Google's cookies go the same way", async ({ page, baseURL }) => {
  await plantStorage(page, baseURL, { [ANSWER]: ANSWERS[1][1](), ...OF_THE_SISTER });
  // An address made of numbers has no domain to write a cookie for: for the host alone.
  await plantCookies(page, baseURL, [...TAG_COOKIES, ...OTHER_COOKIES].map((cookie) => ({ ...cookie, domain: false, secure: false })));
  await open(page);
  expect(await stored(page)).toEqual(OF_THE_SISTER);
  expect(await cookieNames(page)).toEqual(OTHER_COOKIES.map(({ name }) => name).sort());
  expectHealthyPage(page);
});
