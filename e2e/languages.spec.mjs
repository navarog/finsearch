// The languages this site ships, in a browser (README, "Languages"): the
// build as it is, with its own list and its own files. Every file is a
// machine translation that nobody has read, so no language is shown by
// itself. A browser that asks for a shipped language gets one line that
// offers it, in the list's own sentence, while the page stays English; a
// press shows the page in the language, with the ⓘ under a card and the
// footer's sentence. One language goes that whole way, at 1280x800,
// 1000x800 and 390x844, with the question about analytics still on the
// page; every other language is offered, shown and read once. A language
// that is only listed (its file leaves too many card texts in English) is
// neither shown nor offered: it is in the picker with the tag "partly
// translated", and one goes its own whole way. A browser that asks for
// English gets no line and asks for no language's file.
//
// This file is the site's own. e2e/language-choice.spec.mjs and
// e2e/translation-note.spec.mjs, which are the same on every card search,
// try the picker, the line and the note in every case, with made-up
// languages; test/language-files.test.mjs holds the files themselves.
import { readFileSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { browserAsksFor } from "./made-up-language.mjs";

const { test, expect, expectHealthyPage, pageAtRest } = fixtures;

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
// What a language's file, or its rulings file, exports. Such a file is data
// and no code (test/language-files.test.mjs holds that), and is read as data.
const data = (path) => JSON.parse(read(path).replace(/^export default /, "").replace(/;\n$/, ""));
const SITE = JSON.parse(read("package.json")).name;

// The site's languages as the site says it ships them (the shared tests
// hold e2e/languages.site.mjs against the list and the build), each with
// its file.
const files = new Map(ships.languages.map(({ code }) => [code, data(`public/i18n/${code}.js`)]));
/** The site's list as the page read it, from the build, by the browser's
 * import(). The page has the list by then, so it is not asked for again. */
const listOf = (page) => page.evaluate(async () => (await import(new URL("i18n/languages.js", document.baseURI).href)).default);
/** The entry of `code` in it. */
const entryOf = async (page, code) => (await listOf(page)).find((entry) => entry.code === code);

// ---- This site

// The shipped language that goes the whole way, and the listed one.
const WHOLE = "fr";
const LISTED = "de";
const CARDS = JSON.parse(read("src/assets/cards.json"));
const RULINGS = JSON.parse(read("src/assets/rulings.json"));
// A view short enough to show the footer.
const SHORT = "deck=starter";
const ready = (page) => page.locator(".cards-container .card").first();
const searchBox = (page) => page.getByRole("textbox");
// A card to read in a language: the first whose description the file
// gives, found by its latin name, which is the same in every language.
const cardIn = (file, also = () => true) => {
  const entry = CARDS.find((one) => file.cards[one.id]?.description && also(one, file.cards[one.id]));
  return { id: entry.id, find: entry.latin, key: "description", text: file.cards[entry.id].description };
};

// ---- The page

const button = (page) => page.locator(".language-button");
const panel = (page) => page.locator(".language-panel");
const line = (page) => page.locator(".first-visit");
const question = (page) => page.locator(".consent-banner");
const mark = (page) => page.locator(".translation-note-mark");
const box = (page) => page.locator(".translation-note");
const expectLanguage = (page, tag) => expect(page.locator("html")).toHaveAttribute("lang", tag);
const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);

/** The files of the site's languages a page asks for, by name, from now on. */
function askedOf(page) {
  const asked = [];
  page.on("request", (request) => {
    const name = /\/i18n\/([^/?]+)$/.exec(new URL(request.url()).pathname)?.[1];
    if (name) asked.push(name);
  });
  return asked;
}

/** The middle of `locator`, after checking that the control is what lies there. */
async function middle(page, locator) {
  await expect(locator).toHaveCount(1);
  await locator.scrollIntoViewIfNeeded();
  const area = await locator.boundingBox();
  const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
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

/** A text of the interface as `file` says it, with its values put in. */
const says = (file, text, values = {}) => {
  expect(typeof file.texts[text], `the file has "${text}"`).toBe("string");
  return Object.entries(values).reduce((sofar, [name, value]) => sofar.replace(`{${name}}`, value), file.texts[text]);
};

/** The line that offers `entry` to a browser that asks for it, on a page that stays English. */
async function expectOffer(page, entry) {
  await expectLanguage(page, "en");
  await expect(line(page)).toBeVisible();
  await expect(line(page)).toHaveAttribute("lang", entry.code);
  await expect(line(page).locator("p")).toHaveText(entry.offer);
  expect(await line(page).getByRole("button").allInnerTexts()).toEqual([entry.name]);
}

/** A card of the site in the language of `file`: found by the search, and its text is the file's. */
async function expectCardIn(page, file, also) {
  const card = cardIn(file, also);
  await searchBox(page).fill(card.find);
  await expect(page.locator(`[data-translation="${card.key}"]`).filter({ hasText: card.text }).first()).toBeVisible();
  return card;
}

// ---- English

test("a browser that asks for English gets no line, asks for the list and for no language's file, and finds every language in the picker", async ({ page }) => {
  const asked = askedOf(page);
  await browserAsksFor(page, ["en-GB", "en"]);
  await page.goto("./");
  await expect(ready(page)).toBeVisible();
  await pageAtRest(page);
  await expectLanguage(page, "en");
  await expect(line(page)).toHaveCount(0);
  await expect(mark(page)).toHaveCount(0);
  expect(params(page)).toEqual({});
  // The picker, with every language of the list by its own name, and the
  // tag on those that are only partly there.
  await expect(button(page)).toHaveAccessibleName("Language: English");
  await button(page).click();
  await expect(panel(page)).toBeVisible();
  const collator = new Intl.Collator("und");
  const list = await listOf(page);
  expect(list.map((entry) => entry.code)).toEqual(ships.languages.map((entry) => entry.code));
  const expected = [{ code: "en", name: "English", english: "English", state: "shipped" }, ...list].sort((a, b) => collator.compare(a.name, b.name));
  const rows = await panel(page)
    .locator(".language-all .language-row")
    .evaluateAll((all) =>
      all.map((row) => ({
        code: row.dataset.code,
        name: row.querySelector(".language-own").textContent,
        english: row.querySelector(".language-english")?.textContent ?? null,
        partly: row.querySelector(".language-partly")?.textContent ?? null,
      }))
    );
  expect(rows).toEqual(
    expected.map((entry) => ({
      code: entry.code,
      name: entry.name,
      english: entry.english === entry.name ? null : entry.english,
      partly: entry.state === "listed" ? "partly translated" : null,
    }))
  );
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await pageAtRest(page);
  // The list, once; no language's file. Nothing is kept.
  expect(asked).toEqual(["languages.js"]);
  expect(await page.evaluate(() => [Object.keys(localStorage), document.cookie])).toEqual([[], ""]);
  expectHealthyPage(page);
});

// ---- One language, the whole way

const wholeFile = files.get(WHOLE);
const wholeRulings = data(`public/i18n/${WHOLE}.rulings.js`);

for (const size of [null, { width: 1000, height: 800 }])
  test(`${WHOLE} the whole way${size ? ` at ${size.width}x${size.height}` : ""}: offered in one line on a first visit, shown on a press, with a card's note and the footer's sentence`, async ({ page }, testInfo) => {
    if (size) await page.setViewportSize(size);
    const asked = askedOf(page);
    await browserAsksFor(page, [`${WHOLE}-x-first`, WHOLE, "en"]);
    await page.goto("./");
    await expect(ready(page)).toBeVisible();
    await pageAtRest(page);
    const whole = await entryOf(page, WHOLE);
    // A first visit: the page is English, the question about analytics is
    // on it, and one line offers the language in the list's own sentence.
    await expect(question(page)).toBeVisible();
    await expectOffer(page, whole);
    await expect(mark(page)).toHaveCount(0);
    expect(asked).toEqual(["languages.js"]);
    // The picker's button takes a press at its middle, with the line and
    // the question on the page, and so does the line's button below; the
    // page is no wider than the window.
    await press(page, button(page), testInfo);
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);

    // A press: the page is in the language, the line is gone, and the
    // address holds the pick, which cannot be kept before the answer.
    await press(page, line(page).getByRole("button"), testInfo);
    await expectLanguage(page, wholeFile.language);
    await expect(line(page)).toHaveCount(0);
    await expect(question(page)).toBeVisible();
    expect(params(page)).toEqual({ lang: WHOLE });
    expect(asked).toEqual(["languages.js", `${WHOLE}.js`]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    await expect(button(page)).toHaveAccessibleName(says(wholeFile, "Language: {name}", { name: whole.name }));
    await expect(searchBox(page)).toHaveAttribute("placeholder", /\S/);

    // A card's texts are the file's, and under the card is its ⓘ. Its box
    // names the texts, says that a machine translated them, and has the two
    // buttons; it does not say that another text is the printed edition's.
    // The card is one whose name is the species' usual name: the box says
    // of the name that it is from Wikidata.
    await expectCardIn(page, wholeFile, (card, over) => "c" in over);
    const sign = mark(page).first();
    await expect(sign).toHaveAccessibleName(says(wholeFile, "About this translation"));
    await sign.scrollIntoViewIfNeeded();
    await sign.click();
    await expect(box(page)).toBeVisible();
    await expect(box(page).locator("p")).toHaveText([
      says(wholeFile, "A machine translated the texts named here, not the publisher. They may be wrong. When in doubt, the English text counts."),
    ]);
    const whats = await box(page).locator(".translation-note-what").allInnerTexts();
    expect(whats).toContain(says(wholeFile, "machine translation"));
    expect(whats).toContain(says(wholeFile, "the species' usual name in this language, from Wikidata"));
    await expect(box(page).locator(".translation-note-english")).toHaveText(says(wholeFile, "Show the English text"));
    await expect(box(page).locator(".correction-button").first()).toHaveText(says(wholeFile, "Suggest a better translation"));
    // "Show the English text" puts the named texts into English.
    await box(page).locator(".translation-note-english").click();
    await expect(page.locator('[data-translation][lang="en"]').first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    await pageAtRest(page);

    // The rulings of a card are the language's too: its rulings file is
    // asked for when rulings are first shown.
    const ruled = CARDS.find((card) => RULINGS[card.id]);
    await searchBox(page).fill(ruled.latin);
    await page.locator(".rulings-badge").first().click();
    await expect(page.getByRole("dialog")).toContainText(wholeRulings[RULINGS[ruled.id][0].id]);
    expect(asked).toEqual(["languages.js", `${WHOLE}.js`, `${WHOLE}.rulings.js`]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await pageAtRest(page);

    // An address that names the language shows it without a line, also to
    // this browser; at the end of a short list the footer says its sentence.
    await page.goto(`./?lang=${WHOLE}&${SHORT}`);
    await expect(ready(page)).toBeVisible();
    await expectLanguage(page, wholeFile.language);
    await pageAtRest(page);
    await expect(line(page)).toHaveCount(0);
    const [before, after] = says(
      wholeFile,
      "Card names and texts come from the printed edition where one exists. Everything else is machine translation, marked <mark></mark> on the card."
    ).split("<mark></mark>");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText(before.trim());
    await expect(footer).toContainText(after.trim());
    await expect(footer.locator(".correction-button")).toHaveText(says(wholeFile, "Suggest a better translation"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    expectHealthyPage(page);
  });

// ---- A listed language, its whole way

const listedFile = files.get(LISTED);

test(`${LISTED}, which is only listed: not shown and not offered to a browser that asks for it, in the picker with its tag, and shown when it is picked`, async ({ page }, testInfo) => {
  expect(ships.languages.find((entry) => entry.code === LISTED).state).toBe("listed");
  const asked = askedOf(page);
  await browserAsksFor(page, [`${LISTED}-AT`, LISTED, "en"]);
  await page.goto("./");
  await expect(ready(page)).toBeVisible();
  await pageAtRest(page);
  const listed = await entryOf(page, LISTED);
  expect(listed.state).toBe("listed");
  // A first visit: the page is English and has no line, and the language's
  // file is not asked for.
  await expect(question(page)).toBeVisible();
  await expectLanguage(page, "en");
  await expect(line(page)).toHaveCount(0);
  await expect(mark(page)).toHaveCount(0);
  expect(params(page)).toEqual({});
  expect(asked).toEqual(["languages.js"]);
  await expect(button(page)).toHaveAccessibleName("Language: English");

  // The picker has it among the browser's languages and among all, each
  // time with the tag.
  await press(page, button(page), testInfo);
  await expect(panel(page)).toBeVisible();
  const rows = panel(page).locator(`.language-row[data-code="${LISTED}"]`);
  expect(await rows.count()).toBeGreaterThan(0);
  for (const row of await rows.all()) {
    await expect(row.locator(".language-own")).toHaveText(listed.name);
    await expect(row.locator(".language-partly")).toHaveText("partly translated");
  }
  // A shipped language's row has no tag.
  await expect(panel(page).locator(`.language-all .language-row[data-code="${WHOLE}"] .language-partly`)).toHaveCount(0);

  // A pick shows the page in it, with the tag in the language's own words
  // the next time the panel is open.
  await press(page, panel(page).locator(`.language-all .language-row[data-code="${LISTED}"]`), testInfo);
  await expectLanguage(page, listedFile.language);
  await expect(panel(page)).toHaveCount(0);
  await expect(line(page)).toHaveCount(0);
  expect(params(page)).toEqual({ lang: LISTED });
  expect(asked).toEqual(["languages.js", `${LISTED}.js`]);
  await expect(button(page)).toHaveAccessibleName(says(listedFile, "Language: {name}", { name: listed.name }));
  await expectCardIn(page, listedFile);
  await expect(mark(page).first()).toHaveAccessibleName(says(listedFile, "About this translation"));
  await press(page, button(page), testInfo);
  await expect(panel(page).locator(`.language-all .language-row[data-code="${LISTED}"] .language-partly`)).toHaveText(says(listedFile, "partly translated"));
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);

  // An address that names it shows it, to this browser and without a line.
  await pageAtRest(page);
  await page.goto(`./?lang=${LISTED}&${SHORT}`);
  await expect(ready(page)).toBeVisible();
  await expectLanguage(page, listedFile.language);
  await expect(line(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  expectHealthyPage(page);
});

// ---- Every other language, once

for (const { code, state } of ships.languages.filter((one) => one.code !== WHOLE && one.code !== LISTED))
  test(`${code}: ${state === "listed" ? "not offered, shown when it is picked" : "offered to a browser that asks for it, and shown on a press"}`, async ({ page }) => {
    const file = files.get(code);
    await browserAsksFor(page, [code, "en"]);
    await page.goto("./");
    await expect(ready(page)).toBeVisible();
    await pageAtRest(page);
    const entry = await entryOf(page, code);
    expect(entry.state).toBe(state);
    if (state === "listed") {
      // Only partly there: not shown and not offered. It is in the picker, with the tag.
      await expectLanguage(page, "en");
      await expect(line(page)).toHaveCount(0);
      await button(page).click();
      const row = panel(page).locator(`.language-all .language-row[data-code="${entry.code}"]`);
      await expect(row.locator(".language-partly")).toHaveText("partly translated");
      await row.click();
    } else {
      await expectOffer(page, entry);
      await line(page).getByRole("button").click();
    }
    await expectLanguage(page, file.language);
    await expect(line(page)).toHaveCount(0);
    await expect(button(page)).toHaveAccessibleName(says(file, "Language: {name}", { name: entry.name }));
    await expectCardIn(page, file);
    await expect(mark(page).first()).toHaveAccessibleName(says(file, "About this translation"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    expectHealthyPage(page);
  });

// ---- What is kept

test("a pick is kept under the site's own name once the question is answered, and the page then needs no language in its address", async ({ page }) => {
  await browserAsksFor(page, [WHOLE, "en"]);
  await page.goto("./");
  await expect(line(page)).toBeVisible();
  await line(page).getByRole("button").click();
  await expectLanguage(page, wholeFile.language);
  await question(page).locator(".consent-choice").nth(1).click();
  await expect(question(page)).toHaveCount(0);
  await expect.poll(() => params(page)).toEqual({});
  expect(await page.evaluate((key) => localStorage.getItem(key), `${SITE}.language`)).toBe(WHOLE);
  await pageAtRest(page);
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await expectLanguage(page, wholeFile.language);
  await expect(line(page)).toHaveCount(0);
  expect(params(page)).toEqual({});
  expectHealthyPage(page);
});
