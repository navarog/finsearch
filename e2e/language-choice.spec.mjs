// Choosing a language (README, "Languages"): the picker, what is kept of a
// choice and when, and what a first visit is shown. The first tests hold
// the build against what the site says it ships (e2e/languages.site.mjs),
// and that a site whose page does not say it has languages has none of
// this. The others make the page say that it has languages and answer the
// browser's requests with made-up ones (e2e/made-up-language.mjs), whatever
// languages the site has of its own: one that was read, which a site shows
// by itself to a browser that asks for it, one that has shipped unread,
// which is offered in a line, one that is partly there, and seventy more
// to fill the picker. Runs at 1280x800 and 390x844; what a
// first visit shows is tried at 1000x800, 768x1024 and 1280x720 as well,
// and the panel is opened at the widths where the row it stands in wraps.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import {
  CODE,
  NAMES,
  OFFER,
  PARTLY,
  UNREAD,
  browserAsksFor,
  languageFile,
  languageList,
  madeUp,
  ofTheLanguage,
  sayEnglishOnly,
  sayMoreLanguages,
  speak,
  watchingTag,
} from "./made-up-language.mjs";
import countSite from "./count.site.mjs";
import ships from "./languages.site.mjs";
import { SWITCH } from "../src/i18n/languages.mjs";

const { test, expect, expectHealthyPage, pageAtRest, countRequests, ANALYTICS } = fixtures;

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;
const TITLE = /<title>([^<]*)<\/title>/.exec(read("public/index.html"))[1];
// Where the answer about analytics is kept, and where a choice of language is.
const ANSWER = `${SITE}.analytics-choice`;
const KEPT = `${SITE}.language`;

const file = languageFile();
// How many more languages fill the picker: with the three and English, 74.
const MORE = 70;
const ALL = MORE + 4;

const ready = (page) => page.locator(".cards-container > *").first();
const searchBox = (page) => page.getByRole("textbox");
const button = (page) => page.locator(".language-button");
const panel = (page) => page.locator(".language-panel");
const rows = (page, group = "all") => panel(page).locator(`.language-${group} .language-row`);
const row = (page, code, group = "all") => panel(page).locator(`.language-${group} .language-row[data-code="${code}"]`);
const finder = (page) => panel(page).getByRole("searchbox");
const line = (page) => page.locator(".first-visit");
const question = (page) => page.locator(".consent-banner");
const answerButton = (page, which) => question(page).locator(".consent-choice").nth(which === "granted" ? 0 : 1);

const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
const expectParams = (page, expected) => expect.poll(() => params(page), { message: "the address" }).toEqual(expected);
const expectLanguage = (page, code) => expect(page.locator("html")).toHaveAttribute("lang", code);
const narrow = (page) => page.viewportSize().width < 700;

/** What the browser keeps for the site, by key; read without getItem, which a test may be watching. */
const kept = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage[key]])));
const keptLanguage = async (page) => (await kept(page))[KEPT] ?? null;

/** A site with the made-up languages whose page says that it has languages, in a browser that asks for `browser`. */
async function siteWithLanguages(page, { browser = ["en-US", "en"], more = 0 } = {}) {
  await browserAsksFor(page, browser);
  await sayMoreLanguages(page);
  return speak(page, { file, languages: languageList({ more }) });
}

async function open(page, address = "./") {
  await page.goto(address);
  await expect(ready(page)).toBeVisible();
}

/** The question about analytics was answered on an earlier visit. */
const answeredBefore = (page, choice = "denied") =>
  page.addInitScript(([key, value]) => localStorage.setItem(key, value), [ANSWER, JSON.stringify({ choice, date: new Date().toISOString() })]);

/** The middle of `locator`, after checking that the control is what lies there. */
async function middle(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const onTop = await locator.evaluate((element, [px, py]) => {
    const top = document.elementFromPoint(px, py);
    return element === top || element.contains(top);
  }, [x, y]);
  expect(onTop, `the control is what is at its own middle (${Math.round(x)}, ${Math.round(y)})`).toBe(true);
  return [x, y];
}

/** A click or a tap at the middle of `locator`. */
async function press(page, locator, testInfo) {
  const [x, y] = await middle(page, locator);
  if (testInfo.project.use.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function openPicker(page) {
  expect(await button(page).count()).toBe(1);
  await button(page).click();
  await expect(panel(page)).toBeVisible();
}

async function pick(page, code) {
  await openPicker(page);
  expect(await row(page, code).count()).toBe(1);
  await row(page, code).click();
  await expect(panel(page)).toHaveCount(0);
}

/** Where the row the picker stands in ends: the far edge of what it holds. */
const farEnd = (page) =>
  page.locator(".page-bar").evaluate((element) => {
    const style = getComputedStyle(element);
    const area = element.getBoundingClientRect();
    return style.direction === "rtl" ? area.left + parseFloat(style.paddingLeft) : area.right - parseFloat(style.paddingRight);
  });

/** Holds that the open panel is inside the window, whole, that rows of it
 * show whole, and that the page is no wider for it. Returns its box. */
async function expectPanelInWindow(page, where) {
  const size = page.viewportSize();
  const box = await panel(page).boundingBox();
  expect(box.x, `the panel's left edge ${where}`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `the panel's right edge ${where}`).toBeLessThanOrEqual(size.width);
  expect(box.y, `the panel's top ${where}`).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, `the panel's foot ${where}`).toBeLessThanOrEqual(size.height);
  const field = await finder(page).boundingBox();
  expect(field.y, `the search field's top ${where}`).toBeGreaterThanOrEqual(0);
  expect(field.y + field.height, `the search field's foot ${where}`).toBeLessThanOrEqual(size.height);
  const whole = await panel(page)
    .locator(".language-row")
    .evaluateAll((all) => {
      const area = all[0].closest(".language-scroll").getBoundingClientRect();
      return all.filter((one) => {
        const row = one.getBoundingClientRect();
        return row.top >= Math.max(0, area.top) && row.bottom <= Math.min(window.innerHeight, area.bottom) && row.left >= 0 && row.right <= window.innerWidth;
      }).length;
    });
  expect(whole, `rows whole in view ${where}`).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `the page's width ${where}`).toBeLessThanOrEqual(size.width);
  return box;
}

/** Holds that the open panel hangs from its button, 6px under it or over
 * it, where it is no sheet. */
async function expectPanelAtButton(page, where) {
  if (await page.locator(".language-scrim").isVisible()) return;
  const [mark, box] = [await button(page).boundingBox(), await panel(page).boundingBox()];
  const gap = box.y >= mark.y ? box.y - (mark.y + mark.height) : mark.y - (box.y + box.height);
  expect(Math.abs(gap - 6), `the gap between the panel and its button ${where}`).toBeLessThanOrEqual(1);
}

// ---------------------------------------------------------------------------
// As the site ships: what its own file says (e2e/languages.site.mjs).

test("the build ships what the site says it ships: the line that says it has languages, the list, a file for each language, and no made-up one", async ({ page }) => {
  const line = new RegExp(`<meta\\s+name="${SWITCH}"\\s+content="on"`);
  for (const path of ["public/index.html", "build/index.html"]) expect(line.test(read(path)), path).toBe(ships.switch);
  // The list as a browser reads it, by its own import() from the build, and
  // the files beside it.
  await open(page);
  const list = await page.evaluate(async () => (await import(new URL("i18n/languages.js", document.baseURI).href)).default);
  expect(list.map((entry) => ({ code: entry.code, state: entry.state, rulings: entry.rulings === true }))).toEqual(ships.languages);
  expect(ships.switch).toBe(ships.languages.length > 0);
  const files = ["languages.js", ...ships.languages.flatMap(({ code, rulings }) => (rulings ? [`${code}.js`, `${code}.rulings.js`] : [`${code}.js`]))];
  expect(readdirSync(new URL("../build/i18n", import.meta.url)).sort()).toEqual(files.sort());
  for (const code of [CODE, UNREAD, PARTLY]) expect(existsSync(new URL(`../build/i18n/${code}.js`, import.meta.url)), code).toBe(false);
});

test("a site whose page does not say it has languages draws no picker and no line, keeps nothing and looks at no list", async ({ page }) => {
  // The page as a site that ships English only has it: without the line.
  await sayEnglishOnly(page);
  // The browser asks for a language, and a list that has it would be
  // answered: the page asks for neither.
  await browserAsksFor(page, [CODE, "en"]);
  const asked = await speak(page, { file, languages: languageList() });
  await page.addInitScript((key) => localStorage.setItem(key, "qps-ploc"), KEPT);
  await open(page);
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expect(button(page)).toHaveCount(0);
  await expect(line(page)).toHaveCount(0);
  await expect(page.locator(".translation-note-mark")).toHaveCount(0);
  await expectParams(page, {});
  // Answered: still nothing of a language, and what was kept is not read.
  await answerButton(page, "denied").click();
  await expect(question(page)).toHaveCount(0);
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expect(button(page)).toHaveCount(0);
  expect(Object.keys(await kept(page)).sort()).toEqual([ANSWER, KEPT].sort());
  expect(asked).toEqual([]);
  expectHealthyPage(page);
});

test("no made-up language can be reached on the build as it ships", async ({ page }) => {
  for (const code of [CODE, UNREAD, PARTLY, "qaa"]) {
    await open(page, `./?lang=${code}`);
    await expectParams(page, {});
    await expectLanguage(page, "en");
    await expect(page.locator("body")).not.toContainText(/[Ａ-ｚ]/);
    // The picker is there on a site that has languages, and does not name it.
    await expect(button(page)).toHaveCount(ships.switch ? 1 : 0);
    if (ships.switch) await expect(button(page)).toHaveAccessibleName("Language: English");
    await pageAtRest(page);
  }
  expectHealthyPage(page);
});

// ---------------------------------------------------------------------------
// The picker.

test("the picker's button stands at the far end of the row under the search panel, with a globe and the language's name", async ({ page }) => {
  await siteWithLanguages(page);
  await open(page);
  await expect(button(page)).toBeVisible();
  const bar = page.locator(".page-bar");
  // The last thing in the row, and at its right end.
  expect(await bar.evaluate((element) => element.lastElementChild.className)).toBe("language-picker");
  const [rowBox, box] = [await bar.evaluate((element) => {
    const style = getComputedStyle(element);
    const area = element.getBoundingClientRect();
    return { right: area.right - parseFloat(style.paddingRight), top: area.top, bottom: area.bottom };
  }), await button(page).boundingBox()];
  expect(Math.abs(box.x + box.width - rowBox.right)).toBeLessThanOrEqual(1);
  expect(box.y).toBeGreaterThanOrEqual(rowBox.top - 1);
  expect(box.y + box.height).toBeLessThanOrEqual(rowBox.bottom + 1);
  // Under the search panel.
  expect(box.y).toBeGreaterThan((await page.locator(".search-container").boundingBox()).y);
  // A globe, drawn by the icon set, and the name; the code on a narrow window.
  await expect(button(page).locator("svg[data-testid=LanguageIcon]")).toBeVisible();
  await expect(button(page).locator(".language-button-name")).toBeVisible({ visible: !narrow(page) });
  await expect(button(page).locator(".language-button-code")).toBeVisible({ visible: narrow(page) });
  expect((await button(page).innerText()).trim()).toBe(narrow(page) ? "EN" : "English");
  await expect(button(page)).toHaveAccessibleName("Language: English");
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  // In the language shown, it names that language in itself.
  await pick(page, CODE);
  await expectLanguage(page, CODE);
  expect((await button(page).innerText()).trim()).toBe(narrow(page) ? CODE.toUpperCase() : NAMES[CODE].name);
  await expect(button(page)).toHaveAccessibleName(madeUp("Language: Made-up"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  expectHealthyPage(page);
});

test("the panel lists your languages first and then all 74 by their own names, in a box that scrolls by itself", async ({ page }) => {
  await siteWithLanguages(page, { browser: [UNREAD, "en"], more: MORE });
  await answeredBefore(page);
  await open(page);
  await pick(page, CODE);
  await expectLanguage(page, CODE);
  await openPicker(page);
  await expect(button(page)).toHaveAttribute("aria-expanded", "true");
  // The search field has the keyboard.
  await expect(finder(page)).toBeFocused();
  await expect(finder(page)).toHaveAttribute("placeholder", madeUp("Search languages"));

  // Your languages: the one in use, the browser's that the site has, English.
  await expect(panel(page).locator("h3").first()).toHaveText(madeUp("Your languages"));
  expect(await rows(page, "yours").evaluateAll((all) => all.map((one) => one.dataset.code))).toEqual([CODE, UNREAD, "en"]);
  await expect(row(page, CODE, "yours")).toHaveAttribute("aria-current", "true");
  await expect(rows(page, "yours").filter({ hasText: "English" })).toHaveCount(1);

  // All languages, English among them, by their own names in the order of
  // the root collation; the English name beside each that has another.
  await expect(panel(page).locator("h3").nth(1)).toHaveText(`${madeUp("All languages")} ${ALL}`);
  await expect(rows(page)).toHaveCount(ALL);
  const list = [{ code: "en", name: "English", english: "English" }, ...languageList({ more: MORE })];
  const collator = new Intl.Collator("und");
  const expected = [...list].sort((a, b) => collator.compare(a.name, b.name));
  const shown = await rows(page).evaluateAll((all) =>
    all.map((one) => ({
      code: one.dataset.code,
      name: one.querySelector(".language-own").textContent,
      english: one.querySelector(".language-english")?.textContent ?? null,
      lang: one.querySelector(".language-own").lang,
      partly: one.querySelector(".language-partly")?.textContent ?? null,
    }))
  );
  expect(shown.map((one) => one.code)).toEqual(expected.map((one) => one.code));
  expect(shown.map((one) => one.name)).toEqual(expected.map((one) => one.name));
  expect(shown.map((one) => one.english)).toEqual(expected.map((one) => (one.english === one.name ? null : one.english)));
  expect(shown.every((one) => one.lang === one.code)).toBe(true);
  // One is partly there, and says so in the page's language.
  expect(shown.filter((one) => one.partly).map((one) => [one.code, one.partly])).toEqual([[PARTLY, madeUp("partly translated")]]);
  // No flags: no picture in a row but the mark of the one in use.
  expect(await panel(page).locator(".language-row img").count()).toBe(0);
  expect(await panel(page).locator(".language-row svg").count()).toBe(2);

  // Two columns that read across and then down on a wide window, one on a
  // narrow one; the rows scroll in the panel's own box.
  const places = await rows(page).evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map((box) => ({ x: Math.round(box.left), y: Math.round(box.top), height: box.height })));
  const columns = new Set(places.map((place) => place.x)).size;
  expect(columns).toBe(narrow(page) ? 1 : 2);
  const acrossThenDown = places.every((place, index) => index === 0 || place.y > places[index - 1].y || (place.y === places[index - 1].y && place.x > places[index - 1].x));
  expect(acrossThenDown).toBe(true);
  expect(Math.min(...places.map((place) => place.height))).toBeGreaterThanOrEqual(narrow(page) ? 46 : 40);
  const scroll = await panel(page).locator(".language-scroll").evaluate((box) => ({ list: box.scrollHeight, box: box.clientHeight }));
  expect(scroll.list).toBeGreaterThan(scroll.box);
  const box = await panel(page).boundingBox();
  const size = page.viewportSize();
  if (narrow(page)) {
    // A sheet from the bottom over 86% of the window, under a veil.
    expect(box.x).toBe(0);
    expect(box.width).toBe(size.width);
    expect(Math.abs(box.height - size.height * 0.86)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y + box.height - size.height)).toBeLessThanOrEqual(1);
    await expect(page.locator(".language-scrim")).toBeVisible();
    await expect(panel(page).getByRole("button", { name: madeUp("Close") })).toBeVisible();
  } else {
    // Under its button, 560px wide, inside the window.
    const mark = await button(page).boundingBox();
    expect(box.width).toBe(560);
    expect(box.y).toBeGreaterThan(mark.y + mark.height);
    expect(Math.abs(box.x + box.width - (mark.x + mark.width))).toBeLessThanOrEqual(1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await expect(page.locator(".language-scrim")).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);

  // A row is a button, and no link of the page holds a language.
  expect(await rows(page).evaluateAll((all) => all.every((one) => one.tagName === "BUTTON" && one.type === "button"))).toBe(true);
  expect(await page.locator("a[hreflang], a[href*='lang=']").count()).toBe(0);
  expectHealthyPage(page);
});

test("the search field finds a language by its own name, its English name and its code", async ({ page }) => {
  await siteWithLanguages(page, { more: MORE });
  await open(page);
  await openPicker(page);
  const names = () => rows(page).evaluateAll((all) => all.map((one) => one.querySelector(".language-own").textContent));
  await finder(page).fill("po");
  await expect(rows(page)).toHaveCount(2);
  expect(await names()).toEqual(["Polski", "Português"]);
  // While a search is on, the first group is not shown, and the count is of what was found.
  await expect(rows(page, "yours")).toHaveCount(0);
  await expect(panel(page).locator("h3")).toHaveText(["All languages 2"]);
  // The English name of one, its own name, and the start of a code.
  await finder(page).fill("unread");
  expect(await names()).toEqual([NAMES[UNREAD].name]);
  await finder(page).fill(NAMES[PARTLY].name.toUpperCase());
  expect(await names()).toEqual([NAMES[PARTLY].name]);
  await finder(page).fill("qab");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toHaveAttribute("data-code", "qab");
  await finder(page).fill("no such language");
  await expect(rows(page)).toHaveCount(0);
  await finder(page).fill("");
  await expect(rows(page)).toHaveCount(ALL);
  await expect(rows(page, "yours")).toHaveCount(1);
  expectHealthyPage(page);
});

test("by keyboard: the arrow keys go through the rows, Enter picks, Escape closes and the button has the keyboard again", async ({ page }) => {
  await siteWithLanguages(page, { more: MORE });
  await answeredBefore(page);
  await open(page);
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(finder(page)).toBeFocused();
  // Down from the field to the first row, on through the rows, and back up into the field.
  await page.keyboard.press("ArrowDown");
  await expect(rows(page, "yours").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows(page).first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows(page).nth(1)).toBeFocused();
  // A row far down the list is scrolled into the panel's box as the keyboard reaches it.
  for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowDown");
  await expect(rows(page).nth(41)).toBeFocused();
  const within = await rows(page).nth(41).evaluate((one) => {
    const [box, area] = [one.getBoundingClientRect(), one.closest(".language-scroll").getBoundingClientRect()];
    return box.top >= area.top - 1 && box.bottom <= area.bottom + 1;
  });
  expect(within).toBe(true);
  for (let i = 0; i < 43; i++) await page.keyboard.press("ArrowUp");
  await expect(finder(page)).toBeFocused();
  // Escape closes the panel and nothing else, and the button has the keyboard.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  await expectLanguage(page, "en");
  // A search, down to what it found, Enter: the language is shown, the panel is shut.
  await page.keyboard.press("Enter");
  await page.keyboard.type("unread");
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(row(page, UNREAD)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();
  await expectLanguage(page, UNREAD);
  expect(await keptLanguage(page)).toBe(UNREAD);
  // The keyboard leaving the panel for the page closes it.
  await page.keyboard.press("Enter");
  await expect(finder(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(panel(page)).toHaveCount(0);
  expectHealthyPage(page);
});

test("a press outside the panel closes it, and so does the button; a press inside does not", async ({ page }, testInfo) => {
  await siteWithLanguages(page, { more: MORE });
  await open(page);
  await openPicker(page);
  await press(page, panel(page).locator("h3").first(), testInfo);
  await expect(panel(page)).toBeVisible();
  // Outside: the veil on a narrow window, the page on a wide one.
  if (narrow(page)) await page.touchscreen.tap(195, 40);
  else await page.mouse.click(40, 40);
  await expect(panel(page)).toHaveCount(0);
  await openPicker(page);
  if (narrow(page)) await panel(page).getByRole("button", { name: "Close" }).click();
  else await button(page).click();
  await expect(panel(page)).toHaveCount(0);
  await expectLanguage(page, "en");
  await expectParams(page, {});
  expectHealthyPage(page);
});

// The row under the search panel wraps where it has no room for the links,
// a switch and the picker side by side: a tablet held upright, say. And a
// window can be too low for a panel under the button: a phone held sideways.
test("where the row wraps the picker still stands at its far end, and the panel opens inside the window", async ({ page }, testInfo) => {
  const sizes = [
    { width: 768, height: 1024 },
    { width: 844, height: 390 },
  ];
  for (let width = 600; width <= 900; width += 20) sizes.push({ width, height: 800 });
  await siteWithLanguages(page, { more: MORE });
  await answeredBefore(page);
  await open(page);
  for (const size of sizes) {
    const where = `at ${size.width}x${size.height}`;
    await page.setViewportSize(size);
    const [end, mark] = [await farEnd(page), await button(page).boundingBox()];
    expect(Math.abs(mark.x + mark.width - end), `the button's far edge against the row's ${where}`).toBeLessThanOrEqual(1);
    await press(page, button(page), testInfo);
    await expect(panel(page)).toBeVisible();
    await expectPanelInWindow(page, where);
    await expectPanelAtButton(page, where);
    // The search field is what lies at its own middle.
    await middle(page, finder(page));
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
  }
  expectHealthyPage(page);
});

test("the panel opens inside the window wherever its button stands, also in a page written from right to left", async ({ page }, testInfo) => {
  await browserAsksFor(page, ["en-US", "en"]);
  await sayMoreLanguages(page);
  await speak(page, { file: { ...file, dir: "rtl" }, languages: languageList({ more: MORE }) });
  await answeredBefore(page);
  for (const [address, code] of [
    ["./", "en"],
    [`./?lang=${CODE}`, CODE],
  ]) {
    await open(page, address);
    await expectLanguage(page, code);
    if (code === "en") await expect(page.locator("html")).not.toHaveAttribute("dir");
    else await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    // A row laid out otherwise: the button at its start, where a panel that
    // hangs from the button's far edge has the window's edge in its way, and
    // the picker's box as high as a row that is higher than the button, so
    // that the panel hangs lower than the button ends.
    await page.addStyleTag({
      content: ".page-bar { align-items: stretch; min-height: 72px; } .page-bar .language-picker { order: -1; margin-inline: 0 auto; align-self: stretch; }",
    });
    for (const size of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 700, height: 800 },
    ]) {
      const where = `at ${size.width}x${size.height}, in ${code}`;
      await page.setViewportSize(size);
      const [end, mark] = [await farEnd(page), await button(page).boundingBox()];
      expect(Math.abs((code === "en" ? mark.x + mark.width : mark.x) - end), `the button is not at the row's far end ${where}`).toBeGreaterThan(200);
      await press(page, button(page), testInfo);
      await expect(panel(page)).toBeVisible();
      const box = await expectPanelInWindow(page, where);
      expect(box.width).toBe(560);
      await page.keyboard.press("Escape");
      await expect(panel(page)).toHaveCount(0);
    }
    await pageAtRest(page);
  }
  expectHealthyPage(page);
});

test("in a row higher than the button the panel still hangs from the button", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await siteWithLanguages(page, { more: MORE });
  await answeredBefore(page);
  await open(page);
  // A row that stretches what it holds, as one with two lines of links may.
  await page.addStyleTag({ content: ".page-bar { align-items: stretch; min-height: 72px; }" });
  expect((await page.locator(".page-bar").boundingBox()).height).toBeGreaterThanOrEqual(72);
  await press(page, button(page), testInfo);
  await expect(panel(page)).toBeVisible();
  await expectPanelInWindow(page, "in a row 72px high");
  await expectPanelAtButton(page, "in a row 72px high");
  expectHealthyPage(page);
});

test("the panel opens above its button where the window has too little room under it", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await siteWithLanguages(page, { more: MORE });
  await answeredBefore(page);
  await open(page);
  // More above the row than a visit has, so that the page can be scrolled
  // to put the button anywhere in the window: `room` px above its foot.
  await page.addStyleTag({ content: "#root { padding-top: 400px; }" });
  const stand = (room) =>
    button(page).evaluate((element, room) => window.scrollBy(0, element.getBoundingClientRect().bottom - (window.innerHeight - room)), room);
  for (const [room, side] of [
    [120, "above"],
    [460, "below"],
    [300, "above"],
    [340, "below"],
  ]) {
    await stand(room);
    const mark = await button(page).boundingBox();
    expect(Math.abs(mark.y + mark.height - (720 - room)), "the button's place").toBeLessThanOrEqual(1);
    await press(page, button(page), testInfo);
    await expect(panel(page)).toBeVisible();
    const box = await expectPanelInWindow(page, `with ${room}px under the button`);
    if (side === "above") expect(box.y + box.height, "the panel's foot against its button").toBeLessThanOrEqual(mark.y);
    else expect(box.y, "the panel's top against its button").toBeGreaterThanOrEqual(mark.y + mark.height);
    // On either side it hangs from its button, leaves it free and is as wide as ever.
    await expectPanelAtButton(page, `with ${room}px under the button`);
    expect(box.width).toBe(560);
    await middle(page, button(page));
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
  }
  expectHealthyPage(page);
});

// ---------------------------------------------------------------------------
// What is kept of a choice, and when. A browser that asks for the language
// that was read is shown it by itself; "English" is the way out.

const firstVisit = async (page) => {
  await siteWithLanguages(page, { browser: [CODE, "en"] });
  await open(page);
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
};
const english = (page) => line(page).getByRole("button", { name: "English", exact: true });
const keep = (page) => line(page).getByRole("button", { name: madeUp("Keep Made-up"), exact: true });

test("English, with the question unanswered: the address names it, nothing is kept, and a reload is still English", async ({ page }) => {
  await firstVisit(page);
  await expect(question(page)).toBeVisible();
  await english(page).click();
  await expectLanguage(page, "en");
  await expectParams(page, { lang: "en" });
  await expect(line(page)).toHaveCount(0);
  await expect(question(page)).toBeVisible();
  expect(await kept(page)).toEqual({});
  await pageAtRest(page);
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expectParams(page, { lang: "en" });
  await expect(line(page)).toHaveCount(0);
  await expect(question(page)).toBeVisible();
  expect(await kept(page)).toEqual({});
  // Later, by the plain address and with the question never answered: the
  // browser's language and the line again. One more press, never stuck.
  await open(page, "./");
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await expectParams(page, {});
  expect(await kept(page)).toEqual({});
  expectHealthyPage(page);
});

for (const answer of ["granted", "denied"])
  test(`English, then the question answered (${answer}) in the same page view: the choice is kept and the address goes plain`, async ({ page }) => {
    await firstVisit(page);
    const steps = () => page.evaluate(() => window.history.length);
    const before = await steps();
    await english(page).click();
    await expectParams(page, { lang: "en" });
    // The pick is a step of its own: Back undoes it.
    expect(await steps()).toBe(before + 1);
    await answerButton(page, answer).click();
    await expect(question(page)).toHaveCount(0);
    await expectParams(page, {});
    await expectLanguage(page, "en");
    expect(await keptLanguage(page)).toBe("en");
    expect(Object.keys(await kept(page)).sort()).toEqual([ANSWER, KEPT].sort());
    // The address went plain in place, with no step added.
    expect(await steps()).toBe(before + 1);
    await pageAtRest(page);
    await page.reload();
    await expect(ready(page)).toBeVisible();
    await pageAtRest(page);
    await expectLanguage(page, "en");
    await expectParams(page, {});
    await expect(line(page)).toHaveCount(0);
    expect(await keptLanguage(page)).toBe("en");
  });

test("the question answered first, then English: kept at once, the address stays plain, and a link's language changes nothing kept", async ({ page }) => {
  await firstVisit(page);
  await answerButton(page, "granted").click();
  await expect(question(page)).toHaveCount(0);
  // Answering is no choice of a language: the line stays, nothing is kept for one.
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  expect(await keptLanguage(page)).toBe(null);
  await english(page).click();
  await expectLanguage(page, "en");
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, {});
  expect(await keptLanguage(page)).toBe("en");
  await pageAtRest(page);
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expectParams(page, {});
  // A link that names another language shows it and leaves the choice alone.
  await open(page, `./?lang=${UNREAD}`);
  await expectLanguage(page, UNREAD);
  await expectParams(page, { lang: UNREAD });
  await expect(line(page)).toHaveCount(0);
  expect(await keptLanguage(page)).toBe("en");
  await pageAtRest(page);
  // And one that names the language the browser asks for shows that.
  await open(page, `./?lang=${CODE}`);
  await expectLanguage(page, CODE);
  expect(await keptLanguage(page)).toBe("en");
  await pageAtRest(page);
  await open(page, "./");
  await expectLanguage(page, "en");
  await expectParams(page, {});
  expect(await keptLanguage(page)).toBe("en");
  expectHealthyPage(page);
});

test("Keep, with the question unanswered: the address names the language, and after a reload there is no line", async ({ page }) => {
  await firstVisit(page);
  const steps = await page.evaluate(() => window.history.length);
  await keep(page).click();
  await expect(line(page)).toHaveCount(0);
  await expectLanguage(page, CODE);
  await expectParams(page, { lang: CODE });
  expect(await kept(page)).toEqual({});
  // In place: the view is the one it was.
  expect(await page.evaluate(() => window.history.length)).toBe(steps);
  await pageAtRest(page);
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await expectLanguage(page, CODE);
  await pageAtRest(page);
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, { lang: CODE });
  expect(await kept(page)).toEqual({});
  // The answer after a reload keeps nothing: what the address names is a
  // link's, not a choice of this page view.
  await answerButton(page, "denied").click();
  await expect(question(page)).toHaveCount(0);
  expect(await keptLanguage(page)).toBe(null);
  await expectParams(page, { lang: CODE });
  expectHealthyPage(page);
});

test("a pick in the picker is a choice like those of the line: held in the address, then kept with the answer", async ({ page }) => {
  await siteWithLanguages(page);
  await open(page);
  await pick(page, UNREAD);
  await expectLanguage(page, UNREAD);
  await expectParams(page, { lang: UNREAD });
  expect(await kept(page)).toEqual({});
  // A search in it: the address says both, and without the search it still names the pick.
  await searchBox(page).fill(madeUp("a"));
  await expectParams(page, { find: madeUp("a"), lang: UNREAD });
  await searchBox(page).fill("");
  await expectParams(page, { lang: UNREAD });
  await answerButton(page, "denied").click();
  await expectParams(page, {});
  expect(await keptLanguage(page)).toBe(UNREAD);
  await pageAtRest(page);
  // English, picked the same way, is kept the same way.
  await pick(page, "en");
  await expectLanguage(page, "en");
  await expectParams(page, {});
  expect(await keptLanguage(page)).toBe("en");
  // A search text in a kept language: the address names the language, as
  // it would be read as English without it.
  await pick(page, UNREAD);
  await searchBox(page).fill(madeUp("a"));
  await expectParams(page, { find: madeUp("a"), lang: UNREAD });
  expectHealthyPage(page);
});

test("a pick that Back undoes is not kept when the answer comes", async ({ page }) => {
  await firstVisit(page);
  await english(page).click();
  await expectParams(page, { lang: "en" });
  await page.goBack();
  await expectParams(page, {});
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await answerButton(page, "denied").click();
  await expect(question(page)).toHaveCount(0);
  await expectLanguage(page, CODE);
  expect(await keptLanguage(page)).toBe(null);
});

test("nothing is written to the store or read from it before the question is answered", async ({ page }) => {
  // Every read and write of the store, by key, from before the page's own code runs.
  await page.addInitScript(() => {
    window.storeLog = [];
    for (const name of ["getItem", "setItem", "removeItem"]) {
      const original = Storage.prototype[name];
      Storage.prototype[name] = function (key, ...rest) {
        window.storeLog.push(`${name} ${key}`);
        return original.call(this, key, ...rest);
      };
    }
  });
  const ofLanguage = () => page.evaluate((key) => window.storeLog.filter((entry) => entry.endsWith(` ${key}`)), KEPT);
  // A choice from an earlier time is in the store, and the answer is not
  // (it was given more than 180 days ago, say).
  await siteWithLanguages(page, { browser: [CODE, "en"] });
  await page.addInitScript((key) => (localStorage[key] = "qps-plocm"), KEPT);
  await open(page);
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await pageAtRest(page);
  // The page is in the browser's language, not in the kept one, and the store was not asked.
  expect(await ofLanguage()).toEqual([]);
  // A pick is not written either.
  await pick(page, "en");
  await expectLanguage(page, "en");
  await expectParams(page, { lang: "en" });
  expect(await ofLanguage()).toEqual([]);
  expect(await keptLanguage(page)).toBe(UNREAD);
  // With the answer, the pick of this page view is written, and that is all.
  await answerButton(page, "denied").click();
  await expect(question(page)).toHaveCount(0);
  await expectParams(page, {});
  expect(await ofLanguage()).toEqual([`setItem ${KEPT}`]);
  expect(await keptLanguage(page)).toBe("en");
  expectHealthyPage(page);
});

test("a choice kept from before is read once the question is answered, and one the site no longer has counts as none", async ({ page }) => {
  await siteWithLanguages(page, { browser: [CODE, "en"] });
  await page.addInitScript((key) => localStorage.getItem(key) ?? localStorage.setItem(key, "qps-plocm"), KEPT);
  await open(page);
  await expectLanguage(page, CODE);
  await answerButton(page, "granted").click();
  // The visitor's own language is the kept one now, and the line is gone.
  await expectLanguage(page, UNREAD);
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, {});
  await pageAtRest(page);
  // A language the site has no more: as if never chosen.
  await page.evaluate((key) => localStorage.setItem(key, "xx"), KEPT);
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await expectParams(page, {});
  expectHealthyPage(page);
});

// ---------------------------------------------------------------------------
// A first visit.

test("a language that was read is shown by itself, with one line in it and the buttons English and Keep", async ({ page }) => {
  const asked = await siteWithLanguages(page, { browser: [`${CODE}-x-private`, CODE, "en"] });
  await open(page);
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await expect(line(page)).toHaveAttribute("role", "status");
  await expect(line(page).locator("p")).toHaveText(madeUp("Shown in Made-up, the language of your browser."));
  expect(await line(page).getByRole("button").allInnerTexts()).toEqual(["English", madeUp("Keep Made-up")]);
  await expect(english(page)).toHaveAttribute("lang", "en");
  await expect(english(page)).toHaveAttribute("dir", "ltr");
  for (const way of await line(page).getByRole("button").all()) expect((await way.boundingBox()).height).toBeGreaterThanOrEqual(44);
  // The question is still there to be answered, and the line stands with it, under the search panel.
  await expect(question(page)).toBeVisible();
  const [search, lineBox, bar] = [await page.locator(".search-container").boundingBox(), await line(page).boundingBox(), await question(page).boundingBox()];
  expect(lineBox.y).toBeGreaterThanOrEqual(search.y + search.height);
  expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(bar.y);
  // Shown by itself: nothing is kept and the address says nothing.
  await expectParams(page, {});
  expect(await kept(page)).toEqual({});
  expect(asked).toEqual(["languages", CODE]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  expectHealthyPage(page);
});

test("a language nobody has read is offered in one line, in that language, and the page stays English", async ({ page }) => {
  const asked = await siteWithLanguages(page, { browser: [UNREAD, "en"] });
  await open(page);
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expect(page.locator("html")).not.toHaveAttribute("dir");
  await expect(line(page)).toBeVisible();
  await expect(line(page)).toHaveAttribute("lang", UNREAD);
  await expect(line(page)).toHaveAttribute("dir", "ltr");
  await expect(line(page).locator("p")).toHaveText(OFFER);
  expect(await line(page).getByRole("button").allInnerTexts()).toEqual([NAMES[UNREAD].name]);
  expect((await line(page).getByRole("button").boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(asked).toEqual(["languages"]);
  expect(await kept(page)).toEqual({});
  // The button is a choice: the language is shown, the line goes.
  await line(page).getByRole("button").click();
  await expectLanguage(page, UNREAD);
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, { lang: UNREAD });
  expect(await kept(page)).toEqual({});
  expectHealthyPage(page);
});

test("an offer whose sentence the list does not have is made in English", async ({ page }) => {
  await browserAsksFor(page, [UNREAD]);
  await sayMoreLanguages(page);
  await speak(page, { file, languages: languageList().map(({ offer, ...entry }) => entry) });
  await open(page);
  await expect(line(page).locator("p")).toHaveText(`This site is also in ${NAMES[UNREAD].name}, as a machine translation.`);
  await expect(line(page)).not.toHaveAttribute("lang");
  await expectLanguage(page, "en");
});

for (const [what, browser] of [
  ["set to English", ["en-GB", CODE]],
  ["that asks for a language the site does not have", ["xx-XX", "yy"]],
  ["that asks for a language that is only partly there", [PARTLY]],
])
  test(`a browser ${what} sees English and no line`, async ({ page }) => {
    await siteWithLanguages(page, { browser });
    await open(page);
    await pageAtRest(page);
    await expectLanguage(page, "en");
    await expect(line(page)).toHaveCount(0);
    await expect(button(page)).toBeVisible();
    await expectParams(page, {});
    expect(await kept(page)).toEqual({});
    expectHealthyPage(page);
  });

test("a link with a search text is English to everyone, and one that names a language shows it without a line", async ({ page }) => {
  await siteWithLanguages(page, { browser: [CODE] });
  await page.goto("./?find=zzzz");
  await expect(searchBox(page)).toHaveValue("zzzz");
  await expect(button(page)).toBeVisible();
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, { find: "zzzz" });
  await open(page, `./?lang=${UNREAD}`);
  await expectLanguage(page, UNREAD);
  await expect(line(page)).toHaveCount(0);
  await expectParams(page, { lang: UNREAD });
  await pageAtRest(page);
  // A view without a search text and without a language is the visitor's own.
  await open(page, `./?${countSite.short}`);
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  await expectParams(page, Object.fromEntries(new URLSearchParams(countSite.short)));
  expectHealthyPage(page);
});

// On a first visit, with the question about analytics still on the page:
// every control this adds, and those around it, is what lies at its own
// middle and takes a press there.
for (const size of [
  { width: 1280, height: 800 },
  { width: 1000, height: 800 },
  { width: 390, height: 844 },
  // A tablet held upright, where the row wraps, and a low window, where
  // the line and the question leave little room under the button.
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
])
  test(`on a first visit at ${size.width}x${size.height} the line's buttons, the picker and its rows take a press at their middle, and the panel opens inside the window`, async ({ page }, testInfo) => {
    await page.setViewportSize(size);
    await siteWithLanguages(page, { browser: [CODE, "en"], more: MORE });
    await open(page);
    await expectLanguage(page, CODE);
    await expect(line(page)).toBeVisible();
    await expect(question(page)).toBeVisible();
    for (const control of [
      searchBox(page),
      english(page),
      keep(page),
      answerButton(page, "granted"),
      answerButton(page, "denied"),
      button(page),
      ...countSite.nearTheQuestion(page),
    ])
      await middle(page, control);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    // The picker, and a row of it. The page is where a visitor finds it:
    // nothing was scrolled for the panel.
    await page.evaluate(() => window.scrollTo(0, 0));
    await press(page, button(page), testInfo);
    await expect(panel(page)).toBeVisible();
    await expectPanelInWindow(page, `at ${size.width}x${size.height}`);
    await expectPanelAtButton(page, `at ${size.width}x${size.height}`);
    await press(page, row(page, UNREAD, "all"), testInfo);
    await expect(panel(page)).toHaveCount(0);
    await expectLanguage(page, UNREAD);
    await expectParams(page, { lang: UNREAD });
    await expect(question(page)).toBeVisible();
    await pageAtRest(page);
    // The line again, and its two buttons.
    await open(page, "./");
    await expectLanguage(page, CODE);
    await press(page, keep(page), testInfo);
    await expect(line(page)).toHaveCount(0);
    await expectParams(page, { lang: CODE });
    await pageAtRest(page);
    await open(page, "./");
    await expectLanguage(page, CODE);
    await press(page, english(page), testInfo);
    await expectLanguage(page, "en");
    await expect(question(page)).toBeVisible();
    expect(await kept(page)).toEqual({});
    expectHealthyPage(page);
  });

// ---------------------------------------------------------------------------
// What the counters learn of a language: nothing.

test("the title, the description and the preview texts are the same in every language", async ({ page }) => {
  const head = () =>
    page.evaluate(() => [document.title, ...[...document.head.querySelectorAll("meta[name=description], meta[property^='og:'], meta[name^='twitter:'], link[rel=canonical]")].map((one) => one.outerHTML)]);
  await siteWithLanguages(page, { browser: [CODE] });
  await answeredBefore(page);
  await open(page, "./?lang=en");
  const inEnglish = await head();
  expect(inEnglish[0]).toBe(TITLE);
  expect(inEnglish.length).toBeGreaterThan(5);
  for (const code of [CODE, UNREAD]) {
    await pick(page, code);
    await expectLanguage(page, code);
    await pageAtRest(page);
    expect(await head()).toEqual(inEnglish);
  }
  await pageAtRest(page);
  await page.reload();
  await expectLanguage(page, UNREAD);
  expect(await head()).toEqual(inEnglish);
});

test("Google's tag learns nothing of a language that is shown by itself, offered, picked, kept or written into the address", async ({ page }) => {
  const tag = await watchingTag(page, ANALYTICS);
  await answeredBefore(page, "granted");
  await siteWithLanguages(page, { browser: [CODE, UNREAD], more: MORE });
  // Shown by itself, with the line.
  await open(page, `./?utm_source=bgg&${countSite.short}`);
  await expectLanguage(page, CODE);
  await expect(line(page)).toBeVisible();
  const { protocol, hostname, pathname } = new URL(page.url());
  const plain = `${protocol}//${hostname}${pathname}?utm_source=bgg`;
  // The stand-in reports a page view when it starts, one for every change
  // of the address it hears of, and every click.
  const views = () => tag.hits.filter((hit) => hit.en === "page_view").length;
  await expect.poll(views, { message: "the tag's first hit" }).toBe(1);
  // English from the line: kept. Then picked in the picker, by its search field.
  await english(page).click();
  await expectLanguage(page, "en");
  expect(await keptLanguage(page)).toBe("en");
  await openPicker(page);
  await finder(page).fill("unread");
  await row(page, UNREAD).click();
  await expectLanguage(page, UNREAD);
  expect(await keptLanguage(page)).toBe(UNREAD);
  // A search in it writes the language into the address, with the pushState the tag listens for.
  await searchBox(page).fill(madeUp("a"));
  await expect.poll(() => params(page).lang).toBe(UNREAD);
  await searchBox(page).fill("");
  await expect.poll(() => params(page).lang).toBe(undefined);
  // A link that names a language, opened in this tab; the page shown again from the back/forward cache.
  await pageAtRest(page);
  await open(page, `./?utm_source=bgg&lang=${CODE}&${countSite.short}`);
  await expectLanguage(page, CODE);
  await expect.poll(views).toBe(2);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect.poll(views).toBe(3);
  // Every link of the page, and every button of the picker, pressed: a tag
  // with "Outbound clicks" on reports a link's address.
  await page.evaluate(() => document.addEventListener("click", (event) => event.target.closest("a[href]") && event.preventDefault()));
  await expect(page.getByRole("contentinfo")).toBeVisible();
  const links = page.locator("a[href]");
  const count = await links.count();
  expect(count).toBeGreaterThan(5);
  for (let i = 0; i < count; i++) await links.nth(i).dispatchEvent("click");
  await openPicker(page);
  await row(page, UNREAD).click();
  await expectLanguage(page, UNREAD);
  await expect.poll(() => tag.hits.filter((hit) => hit["ep.link_url"]).length, { message: "a click for each link" }).toBe(count);
  // Two page loads and the page shown again: no change of the address was heard of.
  expect(views()).toBe(3);
  // The address it was told never held the view; the title is the English one.
  expect([...new Set(tag.hits.map((hit) => hit.dl))].sort()).toEqual([plain, `${new URL("./", page.url()).href}?utm_source=bgg`].sort());
  expect([...new Set(tag.hits.map((hit) => hit.dt))]).toEqual([TITLE]);
  expect(tag.hits.filter((hit) => hit["ep.link_url"]).length).toBe(count);
  expect(ofTheLanguage(tag.sent)).toEqual([]);
  for (const link of await page.locator(".site-links a").all()) await expect(link).toHaveAttribute("referrerpolicy", "origin");
  // The check itself: told the address bar as it is while it names the
  // language, the stand-in does pass the language on.
  await searchBox(page).fill(madeUp("a"));
  await expect.poll(() => params(page).lang).toBe(UNREAD);
  expect(ofTheLanguage(tag.sent)).toEqual([]);
  await page.evaluate(() => window.dataLayer.push(["config", "G-CHECK", { page_location: window.location.href }]));
  await expect.poll(() => ofTheLanguage(tag.sent).length, { message: "a leak, when there is one" }).toBeGreaterThan(0);
});

test.describe("where visits are counted without cookies", () => {
  test.use({ site: "views" });

  test("the count's requests carry nothing of the language, whatever is shown, picked or kept", async ({ page, context }) => {
    await siteWithLanguages(page, { browser: [CODE, "en"] });
    const said = () => context.counted.map((request) => decodeURIComponent(`${request.method} ${request.url} ${request.body || ""} ${JSON.stringify(request.headers)}`));
    // Shown by itself; then a pick, held in the address; then kept.
    await open(page);
    await expectLanguage(page, CODE);
    await expect.poll(() => context.counted.length).toBe(2);
    await pick(page, UNREAD);
    await expectParams(page, { lang: UNREAD });
    await pageAtRest(page);
    await page.reload();
    await expectLanguage(page, UNREAD);
    await expect.poll(() => context.counted.length).toBe(4);
    await answerButton(page, "denied").click();
    await pick(page, CODE);
    expect(await keptLanguage(page)).toBe(CODE);
    await pageAtRest(page);
    await page.reload();
    await expectLanguage(page, CODE);
    await expect.poll(() => context.counted.length).toBe(6);
    await pageAtRest(page);
    // What each load sent is what a load in English sends.
    const [visit, view] = countRequests(context);
    expect(countRequests(context)).toEqual([visit, view, visit, view, visit, view]);
    expect(ofTheLanguage(said())).toEqual([]);
    // The check itself finds the language where it is.
    expect(ofTheLanguage([`POST https://example.org/count?p=/&lang=${CODE}`]).length).toBe(1);
  });
});
