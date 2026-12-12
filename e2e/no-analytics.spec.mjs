// The site used Google Analytics until 12 December 2026, behind a question
// on the page. It asks no host of Google Analytics any more, and nothing on
// the page asks the visitor anything. Held here, on the build shown as the
// published site, where a visitor of before has what that time left in the
// browser:
//
// - no request to a host of Google Analytics is made for the list, for a
//   card, or when a language is picked: on a first visit, and for a visitor
//   who had said yes and has Google's cookies in the browser. The check is
//   the one every test of the suite ends with
//   (`expectNothingAskedOfGoogleAnalytics`, e2e/fixtures.mjs), asked here
//   after each step;
// - nothing asks: no question's box, no "Accept" or "Decline", no
//   "Analytics choice" in the footer, in English and in every language the
//   site ships, for a first visit and for a visitor who had answered.
//
// Runs at 1280x800 and 390x844. test/no-analytics.test.mjs holds the source
// and the built files to naming no host of Google Analytics;
// e2e/leftovers.spec.mjs holds what is removed for a visitor of before. The
// same file in wyrmsearch, finsearch and expeditions
// (test/count-pins.test.mjs pins it).
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, expectNothingAskedOfGoogleAnalytics, pageAtRest, runLaterTimers, LIVE } from "./fixtures.mjs";
import { ASKED_ONCE, expectNothingAsks } from "./kept.mjs";
import count from "./count.site.mjs";
import ships from "./languages.site.mjs";
import site from "./kept.site.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const NAME = JSON.parse(read("package.json")).name;
const ANSWER = `${NAME}.analytics-choice`;
const CODE = ships.languages[0]?.code;

const searchBox = (page) => page.locator(".search-container input").first();
const entries = (page) => page.locator(".cards-container > *");
const footer = (page) => page.getByRole("contentinfo");

async function open(page, address = "./") {
  await page.goto(address);
  await expect(searchBox(page)).toBeVisible();
  await pageAtRest(page);
}

/**
 * A visitor of before: the answer in the site's storage, written on a
 * document of the site that is not the page, and the cookies Google's tag
 * kept for the host after a yes.
 */
async function visitedBefore(page, choice) {
  await page.goto(new URL("robots.txt", LIVE).href);
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [ANSWER, JSON.stringify({ choice, date: new Date().toISOString() })]);
  if (choice !== "granted") return;
  const { hostname } = new URL(LIVE);
  await page.context().addCookies(
    ["_ga", "_ga_OWNID12345", "_gid"].map((name) => ({ name, value: "GA1.1.1111111111.1700000000", domain: `.${hostname}`, path: "/", expires: Math.round(Date.now() / 1000) + 3600 }))
  );
}

const VISITORS = [
  ["on a first visit", null],
  ["for a visitor who had said yes, with Google's cookies in the browser", "granted"],
  ["for a visitor who had said no", "denied"],
];

test.describe("the published site", () => {
  test.use({ site: "views" });

  test.beforeEach(async ({ page }) => {
    // The page's timers are Playwright's, so runLaterTimers can run them ahead.
    await page.clock.install();
  });

  for (const [who, choice] of VISITORS) {
    test(`${who} no host of Google Analytics is asked: for the list, for a card, and when a language is picked`, async ({ page, context }) => {
      if (choice) await visitedBefore(page, choice);
      const asked = new Set();
      context.on("request", (request) => asked.add(new URL(request.url()).host));
      const step = async (name) => {
        await runLaterTimers(page);
        expectNothingAskedOfGoogleAnalytics(context);
        expect(context.elsewhere, `requests to another host after ${name}`).toEqual([]);
      };
      // The list.
      await open(page);
      await step("the list");
      // A card: the list narrowed to it; then, on the whole list again,
      // what opens on a card (the first of the site's, where it has any).
      await searchBox(page).fill(site.finds[0]);
      await expect(entries(page).first()).toBeVisible();
      await step("a search for a card");
      await searchBox(page).fill("");
      for (const { name, button, opened } of site.opens.slice(0, 1)) {
        const mark = page.locator(button).first();
        await expect(mark, name).toBeVisible();
        await mark.scrollIntoViewIfNeeded();
        await mark.click();
        await expect(page.locator(opened).first(), name).toBeVisible();
        await step(`a press on a card: ${name}`);
        await page.keyboard.press("Escape");
        await expect(page.locator(opened), name).toHaveCount(0);
      }
      // A language picked, and the page loaded again in it.
      if (ships.switch) {
        await page.locator(".language-button").click();
        await page.locator(`.language-panel .language-all .language-row[data-code="${CODE}"]`).click();
        await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${CODE}$`, "i"));
        await step("a language picked");
        await pageAtRest(page);
        await open(page);
        await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${CODE}$`, "i"));
        await step("a reload in that language");
      }
      // Control: the hosts were there to be seen; the site's own and the
      // count's two were asked, and those alone.
      expect([...asked].filter((host) => host !== new URL(LIVE).host).length).toBe(2);
      expect(context.counted.length).toBeGreaterThan(0);
      expectHealthyPage(page);
    });

    test(`${who} nothing on the page asks anything, above the cards or in the footer`, async ({ page }) => {
      if (choice) await visitedBefore(page, choice);
      await open(page);
      await expectNothingAsks(page, expect, "the list");
      // The first thing under the search panel is the row with the links,
      // or the line of a first visit above it: no box between them.
      const next = await page.locator(".search-container").evaluate((panel) => {
        let after = panel.nextElementSibling;
        while (after && !after.getBoundingClientRect().height) after = after.nextElementSibling;
        return after ? after.className.split(" ")[0] : null;
      });
      expect(["page-bar", "first-visit"]).toContain(next);
      // A short list, down to the footer: its last line has links only.
      await open(page, `./?${count.short}`);
      await expect(footer(page)).toBeVisible();
      await expectNothingAsks(page, expect, "a short list with the footer");
      await expect(footer(page).locator("p").last().getByRole("link")).toHaveCount(2);
      await expect(footer(page).getByRole("button")).toHaveCount(0);
      expectHealthyPage(page);
    });
  }

  for (const { code } of ships.languages) {
    test(`in ${code} nothing on the page asks anything, and no text of the question is left in the language's file`, async ({ page }) => {
      await open(page, `./?lang=${code}&${count.short}`);
      await expect(page.locator("html")).not.toHaveAttribute("lang", "en");
      await expect(footer(page)).toBeVisible();
      await expectNothingAsks(page, expect, code);
      // The footer's last line: its two links, and nothing to press.
      await expect(footer(page).locator(":scope > p").last().getByRole("link")).toHaveCount(2);
      await expect(footer(page).locator(":scope > p").last().getByRole("button")).toHaveCount(0);
      // The file the page was shown from, as the browser was given it.
      const texts = await page.evaluate(async (name) => Object.keys((await import(new URL(`i18n/${name}.js`, document.baseURI).href)).default.texts), code);
      expect(texts.length).toBeGreaterThan(50);
      expect(texts.filter((text) => ASKED_ONCE.includes(text))).toEqual([]);
      // The full list too, above the cards.
      await open(page, `./?lang=${code}`);
      await expectNothingAsks(page, expect, `${code}, the list`);
      expectHealthyPage(page);
    });
  }
});

test("on a local build nothing asks either, at the first sight of the page and after it has settled", async ({ page }) => {
  // What is drawn from the first card on: the question never appears, also
  // not for a moment.
  await page.addInitScript(() => {
    window.questionSeen = 0;
    new MutationObserver(() => {
      if (document.querySelector(".consent-banner")) window.questionSeen++;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("./");
  await expect(entries(page).first()).toBeVisible();
  await pageAtRest(page);
  await expectNothingAsks(page, expect, "the list");
  expect(await page.evaluate(() => window.questionSeen)).toBe(0);
  expectHealthyPage(page);
});
