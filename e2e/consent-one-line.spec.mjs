// The question about Google Analytics is one line and two buttons, in a box
// that is small: no paragraph, no list, and nothing about the count without
// cookies, which the footer says in one short line with a link to the
// README's part "What is counted". Held here on a first visit, with the
// question unanswered:
//
// - the box's height at 1280x800 (the line and both buttons in one row), at
//   390x844 (the line in one row, the buttons side by side) and at 320x568;
// - that the box holds one element with words besides its two buttons, and
//   never the counter's name;
// - that both buttons are one size and at least 44px high;
// - that nothing in it is cut off or reaches out of the box or the window,
//   in English and in every language the site ships, at 390 and 320 px wide,
//   and in the tests' made-up language, with a word too long for a button;
// - that the footer has the count's line and its link where visits are
//   counted, that the link is what lies at its own middle, and that the page
//   says nothing of a count where none is sent;
// - that in every language the footer's line takes one row or two at 390 and
//   320 px wide (it takes two at 320 px, and at 390 px in some languages),
//   with its link whole.
//
// The build is shown as the published site, where visits are counted, and
// once as the local build it is, where nothing is (e2e/fixtures.mjs, `site`).
// What happens after an answer is e2e/consent.spec.mjs. The same file in
// wyrmsearch, finsearch and expeditions (test/consent.test.mjs pins it).
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import count from "./count.site.mjs";
import ships from "./languages.site.mjs";
import { CODE, languageFile, madeUp, speak } from "./made-up-language.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;
const OWN = JSON.parse(read("src/footer/sites.json")).find((site) => site.id === SITE);

// The words, as the English page shows them.
const LINE = "May Google Analytics count your visit?";
const LINE_WITHOUT_A_COUNT = "May we count your visit?";
const ANSWERS = ["Accept", "Decline"];
const FOOTER_LINE = "Visits are counted with GoatCounter, no cookies.";
const LINK = "What is counted";
// Where the link leads: the README's part of that name, on the repository's page.
const LINK_ADDRESS = `${OWN.source}#what-is-counted`;

// The three windows, and how high the box may be in each. In another language
// the line may take two rows on a phone, and the box may be 150px high.
const WINDOWS = [
  { width: 1280, height: 800, atMost: 72, oneRow: true },
  { width: 390, height: 844, atMost: 120, oneRow: false },
  { width: 320, height: 568, atMost: 150, oneRow: false },
];
const IN_A_LANGUAGE = 150;
const PHONES = WINDOWS.slice(1);

const box = (page) => page.locator(".consent-banner");
const footer = (page) => page.getByRole("contentinfo");
const sized = ({ width, height }) => `${width}x${height}`;

async function open(page, address = "./") {
  await page.goto(address);
  await expect(page.locator(".search-container input").first()).toBeVisible();
  await expect(box(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
}

/** The box as it is drawn: its height, every element in it that has words of
 * its own, the rows the line takes, the buttons' sizes and places, and what
 * is cut off or reaches out. */
const drawn = (page) =>
  box(page).evaluate((section) => {
    const round = (number) => Math.round(number * 100) / 100;
    const wordsOf = (element) => [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    // The boxes of an element's own words, row by row.
    const rowsOf = (element) =>
      wordsOf(element).flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].filter((part) => part.width > 0);
      });
    const edge = section.getBoundingClientRect();
    const inside = (part, outer) => part.left >= outer.left - 0.5 && part.right <= outer.right + 0.5 && part.top >= outer.top - 0.5 && part.bottom <= outer.bottom + 0.5;
    const parts = [...section.querySelectorAll("*")];
    const withWords = parts.filter((element) => wordsOf(element).length);
    const texts = withWords.filter((element) => element.tagName !== "BUTTON");
    const buttons = parts.filter((element) => element.tagName === "BUTTON");
    const named = (element) => `${element.tagName.toLowerCase()} "${element.textContent.trim()}"`;
    const cut = [];
    for (const element of [section, ...parts]) {
      const own = element.getBoundingClientRect();
      const clips = getComputedStyle(element).overflow !== "visible" || getComputedStyle(element).textOverflow !== "clip";
      if (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1) cut.push(`${named(element)} is larger than its own box`);
      if (clips) cut.push(`${named(element)} clips what does not fit`);
      if (!inside(own, edge)) cut.push(`${named(element)} reaches out of the box`);
      // Its words inside its own box: a word too long for a button would lie over the button's edge.
      if (rowsOf(element).some((row) => !inside(row, own))) cut.push(`the words of ${named(element)} reach out of it`);
    }
    const line = texts[0];
    const lineBox = line?.getBoundingClientRect();
    const sameRow = (a, b) => a.top < b.bottom && b.top < a.bottom;
    return {
      height: round(edge.height),
      words: withWords.map((element) => [element.tagName, element.textContent.trim()]),
      rowsOfTheLine: line ? new Set(rowsOf(line).map((row) => Math.round(row.top))).size : 0,
      buttons: buttons.map((button) => {
        const own = button.getBoundingClientRect();
        return { width: round(own.width), height: round(own.height), top: round(own.top) };
      }),
      inOneRow: !!line && buttons.every((button) => sameRow(lineBox, button.getBoundingClientRect())),
      cut,
      outOfTheWindow: edge.left < 0 || edge.right > document.documentElement.clientWidth,
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      namesTheCounter: /goatcounter/i.test(section.textContent),
    };
  });

/** What holds of the box at every size and in every language: one line and
 * two buttons, nothing else with words, nothing cut off, the two buttons of
 * one size, side by side and large enough for a finger; and its height,
 * where one is asked (`atMost`). */
function expectSmall(seen, { line, answers = ANSWERS, atMost = null, where }) {
  expect(seen.words, `${where}: one line of text, then the two buttons, and no other element with words`).toEqual([["H2", line], ...answers.map((answer) => ["BUTTON", answer])]);
  expect(seen.namesTheCounter, `${where}: the box does not name the counter`).toBe(false);
  expect(seen.cut, `${where}: nothing is cut off`).toEqual([]);
  expect([seen.outOfTheWindow, seen.sideways], `${where}: nothing reaches out of the window`).toEqual([false, false]);
  if (atMost) expect(seen.height, `${where}: the box's height`).toBeLessThanOrEqual(atMost);
  const [yes, no] = seen.buttons;
  expect([no.width, no.height], `${where}: both buttons are one size`).toEqual([yes.width, yes.height]);
  expect(yes.height, `${where}: a button's height`).toBeGreaterThanOrEqual(44);
  expect(no.top, `${where}: the buttons stand side by side`).toBe(yes.top);
}

// A language's own words for a text of the interface, from its file, which
// is one statement, `export default { … };`, of data alone.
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

const wordsIn = (code) => JSON.parse(read(`public/i18n/${code}.js`).replace(/^export default /, "").replace(/;\n$/, "")).texts;

test.describe("the published site, where visits are counted without cookies", () => {
  test.use({ site: "views" });

  for (const size of WINDOWS) {
    test(`at ${sized(size)} the question is one line and two buttons, in a box at most ${size.atMost}px high`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      const seen = await drawn(page);
      expectSmall(seen, { line: LINE, atMost: size.atMost, where: sized(size) });
      // On a desk: the line and both buttons in one row. On a phone of 390px:
      // the line in one row, with the buttons under it or beside it.
      if (size.oneRow) expect(seen.inOneRow, "the line and both buttons stand in one row").toBe(true);
      if (size.width >= 390) expect(seen.rowsOfTheLine, "the rows the line takes").toBe(1);
      test.info().annotations.push({ type: "the box", description: `${seen.height}px high at ${sized(size)}, the line in ${seen.rowsOfTheLine} row(s)` });
      expectHealthyPage(page);
    });
  }

  test("the footer says the count in one short line, with a link to what is counted", async ({ page }) => {
    await open(page, `./?${count.short}`);
    await expect(footer(page)).toBeVisible();
    // Where the count's line stood: right after the notice.
    const line = footer(page).locator(".site-notice + p");
    await expect(line).toHaveText(`${FOOTER_LINE} ${LINK}`);
    await expect(footer(page).getByText(/GoatCounter|counted/)).toHaveCount(1);
    const links = line.getByRole("link");
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText(LINK);
    await expect(links).toHaveAttribute("href", LINK_ADDRESS);
    // The part the link names is in the README, once, under that heading.
    expect(read("README.md").match(/^## What is counted$/gm)).toHaveLength(1);
    // The question itself says nothing of that count.
    await expect(box(page)).not.toContainText(/GoatCounter|cookie/i);
    expectHealthyPage(page);
  });

  // The link is new on the page, so it is tried where the question is still
  // unanswered: it is what lies at its own middle, whole, inside the window.
  for (const size of [{ width: 1280, height: 800 }, { width: 1000, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    test(`on a first visit at ${sized(size)} the footer's link lies at its own middle, in one row`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, `./?${count.short}`);
      await expect(box(page)).toBeVisible();
      const link = footer(page).getByRole("link", { name: LINK, exact: true });
      await expect(link).toHaveCount(1);
      await link.scrollIntoViewIfNeeded();
      expect(await placed(link)).toEqual(WHOLE);
      // A press there would reach it (tried, not pressed: the link leaves the site).
      await link.click({ trial: true });
    });
  }

  // Every language the site ships, on the two phones: the line may take two
  // rows there. The words are the language's own, from its file. The footer's
  // line is longer than the narrower phone is wide, and in some languages
  // than the wider one, so it takes two rows there; its link stays in one
  // piece.
  for (const { code } of ships.languages) {
    test(`in ${code} nothing of the question is cut off at 390 and 320 px wide, and the footer has the line in one row or two, with the link whole`, async ({ page }) => {
      test.skip(test.info().project.name !== "phone", "the two phone windows, once");
      const texts = wordsIn(code);
      for (const text of [LINE, ...ANSWERS, FOOTER_LINE, LINK]) expect(texts[text], `${code}: its file has "${text}"`).toEqual(expect.stringMatching(/\S/));
      for (const size of PHONES) {
        await page.setViewportSize(size);
        await open(page, `./?lang=${code}&${count.short}`);
        await expect(page.locator("html")).not.toHaveAttribute("lang", "en");
        const where = `${code} at ${sized(size)}`;
        const seen = await drawn(page);
        expectSmall(seen, { line: texts[LINE], answers: ANSWERS.map((answer) => texts[answer]), atMost: IN_A_LANGUAGE, where });
        expect(seen.rowsOfTheLine, `${where}: the line takes one row or two`).toBeLessThanOrEqual(2);
        test.info().annotations.push({ type: "the box", description: `${seen.height}px high in ${where}, the line in ${seen.rowsOfTheLine} row(s)` });
        const line = footer(page).locator(".site-notice + p");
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

  // The tests' made-up language has wide letters, which may be parted
  // anywhere (e2e/made-up-language.mjs). Here one answer is a word longer
  // than a button on a phone, in each of the three sites: the word breaks
  // inside its button, and neither the box nor the page grows wider for it.
  // No height is asked here: the line takes the rows it needs.
  test("a word too long for its button breaks inside it: nothing reaches out of the box or the window, and the buttons stay one size", async ({ page }) => {
    const file = languageFile();
    const answers = [madeUp(ANSWERS[0]), madeUp(ANSWERS[1]).repeat(2)];
    file.texts[ANSWERS[1]] = answers[1];
    await speak(page, { file });
    for (const size of WINDOWS) {
      await page.setViewportSize(size);
      await open(page, `./?lang=${CODE}`);
      await expect(page.locator("html")).toHaveAttribute("lang", CODE);
      const seen = await drawn(page);
      expectSmall(seen, { line: madeUp(LINE), answers, where: `the made-up language at ${sized(size)}` });
    }
  });
});

test.describe("a local build, where nothing is counted", () => {
  for (const size of WINDOWS) {
    test(`at ${sized(size)} the question is the same small box, and asks in the words it had`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      const seen = await drawn(page);
      expectSmall(seen, { line: LINE_WITHOUT_A_COUNT, atMost: size.atMost, where: sized(size) });
      if (size.oneRow) expect(seen.inOneRow, "the line and both buttons stand in one row").toBe(true);
      expect(seen.rowsOfTheLine, "the rows the line takes").toBe(1);
      expectHealthyPage(page);
    });
  }

  test("the footer has no line about a count and no link to one", async ({ page }) => {
    await open(page, `./?${count.short}`);
    await expect(footer(page)).toBeVisible();
    await expect(footer(page).getByText(/GoatCounter|counted/)).toHaveCount(0);
    await expect(footer(page).getByRole("link", { name: LINK })).toHaveCount(0);
    // Control: the notice, which the count's line would follow, is there.
    await expect(footer(page).locator(".site-notice")).toHaveCount(1);
  });
});
