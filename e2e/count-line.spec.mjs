// The footer's line about the count without cookies: "Visits are counted
// with GoatCounter, no cookies.", with a link to the README's part "What is
// counted" (src/footer/Footer.jsx; `countLine` in src/count/count.mjs).
// It is the one place where the page speaks of a count. Held here:
//
// - where visits are counted the footer has the line once, right after the
//   notice, word for word, with its link;
// - the link is what lies at its own middle, whole and inside the window,
//   at 1280x800, 1000x800, 390x844 and 320x568;
// - in every language the site ships the line and the link are the
//   language's own words, the line takes one row or two at 390 and 320 px
//   wide (it takes two at 320 px, and at 390 px in some languages), and the
//   link stays whole;
// - where nothing is counted (a local build, a copy of the build under
//   another host name) the footer has neither the line nor the link, in
//   English and in every language.
//
// The build is shown as the published site, where visits are counted, and
// as the local build it is, where nothing is (e2e/fixtures.mjs, `site`).
// What is sent is e2e/count.spec.mjs. The same file in wyrmsearch,
// finsearch and expeditions (test/count-pins.test.mjs pins it).
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest, serveBuildAt, standInForCounter, SAID, WHAT_IS_COUNTED, WHAT_IS_COUNTED_AT } from "./fixtures.mjs";
import count from "./count.site.mjs";
import ships from "./languages.site.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;
const OWN = JSON.parse(read("src/footer/sites.json")).find((site) => site.id === SITE);

// The words, as the English page shows them.
const FOOTER_LINE = "Visits are counted with GoatCounter, no cookies.";
const LINK = "What is counted";
// Where the link leads: the README's part of that name, on the repository's page.
const LINK_ADDRESS = `${OWN.source}${WHAT_IS_COUNTED_AT}`;
const PHONES = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
];

const footer = (page) => page.getByRole("contentinfo");
const sized = ({ width, height }) => `${width}x${height}`;
// The line after the notice, where the count's line stands when there is one.
const afterNotice = (page) => footer(page).locator(".site-notice + p");

async function open(page, address = "./") {
  await page.goto(address);
  await expect(page.locator(".search-container input").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
}

/** The footer's link as it is drawn: whether it is what lies at its own
 * middle, the rows it takes, and whether it and the page are in the window. */
const placed = (link) =>
  link.evaluate((a) => {
    const own = a.getBoundingClientRect();
    const top = document.elementFromPoint(own.left + own.width / 2, own.top + own.height / 2);
    return {
      atItsMiddle: top === a,
      rows: new Set([...a.getClientRects()].map((part) => Math.round(part.top))).size,
      inTheWindow: own.left >= 0 && own.right <= document.documentElement.clientWidth,
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
const WHOLE = { atItsMiddle: true, rows: 1, inTheWindow: true, sideways: false };

// A language's own words for a text of the interface, from its file, which
// is one statement, `export default { … };`, of data alone.
const wordsIn = (code) => JSON.parse(read(`public/i18n/${code}.js`).replace(/^export default /, "").replace(/;\n$/, "")).texts;

test("the words held here are the ones the other tests of the count read", () => {
  expect([SAID.visits, SAID.views, WHAT_IS_COUNTED]).toEqual([FOOTER_LINE, FOOTER_LINE, LINK]);
});

test.describe("the published site, where visits are counted without cookies", () => {
  test.use({ site: "views" });

  test("the footer says the count in one short line, with a link to what is counted", async ({ page }) => {
    await open(page, `./?${count.short}`);
    await expect(footer(page)).toBeVisible();
    // Where the count's line stands: right after the notice.
    const line = afterNotice(page);
    await expect(line).toHaveText(`${FOOTER_LINE} ${LINK}`);
    await expect(footer(page).getByText(/GoatCounter|counted/)).toHaveCount(1);
    const links = line.getByRole("link");
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText(LINK);
    await expect(links).toHaveAttribute("href", LINK_ADDRESS);
    // The part the link names is in the README, once, under that heading.
    expect(read("README.md").match(/^## What is counted$/gm)).toHaveLength(1);
    // Nothing above the footer speaks of a count.
    await expect(page.getByText(/GoatCounter|counted/)).toHaveCount(1);
    expectHealthyPage(page);
  });

  // The link is what lies at its own middle, whole, inside the window.
  for (const size of [{ width: 1280, height: 800 }, { width: 1000, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    test(`on a first visit at ${sized(size)} the footer's link lies at its own middle, in one row`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, `./?${count.short}`);
      const link = footer(page).getByRole("link", { name: LINK, exact: true });
      await expect(link).toHaveCount(1);
      await link.scrollIntoViewIfNeeded();
      expect(await placed(link)).toEqual(WHOLE);
      // A press there would reach it (tried, not pressed: the link leaves the site).
      await link.click({ trial: true });
    });
  }

  // Every language the site ships, on the two phones. The words are the
  // language's own, from its file. The footer's line is longer than the
  // narrower phone is wide, and in some languages than the wider one, so it
  // takes two rows there; its link stays in one piece.
  for (const { code } of ships.languages) {
    test(`in ${code} the footer has the line in the language's own words, in one row or two at 390 and 320 px wide, with the link whole`, async ({ page }) => {
      test.skip(test.info().project.name !== "phone", "the two phone windows, once");
      const texts = wordsIn(code);
      for (const text of [FOOTER_LINE, LINK]) expect(texts[text], `${code}: its file has "${text}"`).toEqual(expect.stringMatching(/\S/));
      for (const size of PHONES) {
        await page.setViewportSize(size);
        await open(page, `./?lang=${code}&${count.short}`);
        await expect(page.locator("html")).not.toHaveAttribute("lang", "en");
        const where = `${code} at ${sized(size)}`;
        const line = afterNotice(page);
        await expect(line, where).toHaveText(`${texts[FOOTER_LINE]} ${texts[LINK]}`);
        const link = line.getByRole("link");
        await expect(link, where).toHaveAttribute("href", LINK_ADDRESS);
        await link.scrollIntoViewIfNeeded();
        // The rows by the line's height: the link is a box of its own in the row.
        const rows = await line.evaluate((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)));
        expect([1, 2], `${where}: the footer's line takes one row or two`).toContain(rows);
        expect(await placed(link), `${where}: the footer's link is whole, at its own middle, in the window`).toEqual(WHOLE);
        test.info().annotations.push({ type: "the footer's line", description: `${rows} row(s) in ${where}` });
        expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), `${where}: the page does not scroll sideways`).toBe(false);
      }
    });
  }
});

/** Holds that the footer is there and says nothing of a count, in English and in the language of `texts`. */
async function expectNoLine(page, texts = null) {
  await expect(footer(page)).toBeVisible();
  // Control: the notice, which the count's line would follow, is there.
  await expect(footer(page).locator(".site-notice")).toHaveCount(1);
  await expect(page.getByText(/GoatCounter|counted/)).toHaveCount(0);
  await expect(footer(page).getByRole("link", { name: LINK })).toHaveCount(0);
  await expect(footer(page).locator(".site-count")).toHaveCount(0);
  if (!texts) return;
  await expect(page.getByText(texts[FOOTER_LINE], { exact: true })).toHaveCount(0);
  await expect(page.getByText(texts[LINK], { exact: true })).toHaveCount(0);
}

test.describe("where nothing is counted", () => {
  test("the footer of a local build has no line about a count and no link to one, in English and in every language", async ({ page }) => {
    await open(page, `./?${count.short}`);
    await expectNoLine(page);
    for (const { code } of ships.languages) {
      await open(page, `./?lang=${code}&${count.short}`);
      await expect(page.locator("html")).not.toHaveAttribute("lang", "en");
      await expectNoLine(page, wordsIn(code));
    }
    expectHealthyPage(page);
  });

  test("a copy of the build under another host name has neither, though its page holds both count addresses", async ({ page, context }) => {
    const address = `https://someone.github.io/${SITE}/`;
    await serveBuildAt(context, address, "views");
    await standInForCounter(context);
    await open(page, `${address}?${count.short}`);
    expect(await page.locator('meta[name="count-visits"]').getAttribute("content")).toMatch(/^https:/);
    await expectNoLine(page);
    for (const { code } of ships.languages.slice(0, 1)) {
      await open(page, `${address}?lang=${code}&${count.short}`);
      await expect(page.locator("html")).not.toHaveAttribute("lang", "en");
      await expectNoLine(page, wordsIn(code));
    }
    expect(context.counted).toEqual([]);
  });
});
