// The note about a card's translation, the same for a ruling, the button
// that opens the form for a better one, and the footer's sentence (README,
// "Languages"). The site ships English only and has none of this; so the
// language here is the made-up one of the tests (e2e/made-up-language.mjs),
// with what a language's file says of where its texts came from: a
// machine, Wikidata, players, or nothing, which is the printed edition
// (e2e/translation-note.site.mjs has the site's cards for it). Runs at
// 1280x800 and 390x844; a first visit is tried at 1000x800 as well.
//
// The form is a page of GitHub's. No test asks for it: the tab a press
// opens is stopped like every request to another host, and its address is
// read from what was stopped.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { readFileSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import { CODE, browserAsksFor, languageFile, languageList, madeUp, hasEnglishLetter, ofTheLanguage, sayMoreLanguages, speak, watchingTag } from "./made-up-language.mjs";
import site from "./translation-note.site.mjs";
import countSite from "./count.site.mjs";
import { FORM as FORM_FILE } from "../src/i18n/correction.mjs";

const { test, expect, ANALYTICS } = fixtures;

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;
const ANSWER = `${SITE}.analytics-choice`;
// Where the form is: a new issue of this site's repository.
const FORM = `https://github.com/navarog/${SITE}/issues/new`;

// The note's words, as the made-up language says them.
const says = (text, values = {}) => Object.entries(values).reduce((sofar, [name, value]) => sofar.replace(`{${name}}`, value), madeUp(text));
const ABOUT = says("About this translation");
const BETTER = says("Suggest a better translation");
const SENTENCE = says("A machine translated the texts named here, not the publisher. They may be wrong. When in doubt, the English text counts.");
// Where no named text is a machine's: a name from Wikidata, players' wording.
const NO_MACHINE = says("The texts named here are not the publisher's. They may be wrong. When in doubt, the English text counts.");
const MACHINE = "machine translation";
const sentenceOf = (card) => (card.rows.some((row) => row.from === MACHINE) ? SENTENCE : NO_MACHINE);
const PRINTED = says("The other texts on this card are from the printed edition.");
const SHOW = says("Show the English text");
const HIDE = says("Hide the English text");
const OFFICIAL = says("Translated from the English ruling. The English text is the official one.");
const ORIGINAL = says("English original");
const FOOTER = says("Card names and texts come from the printed edition where one exists. Everything else is machine translation, marked <mark></mark> on the card.").split("<mark></mark>");

const mark = (place) => place.locator(".translation-note-mark");
const box = (page) => page.locator(".translation-note");
const noteRows = (page) => box(page).locator(".translation-note-rows li");
const better = (page) => box(page).locator(".correction-button");
const toggle = (page) => box(page).locator(".translation-note-english");
const tinted = (place) =>
  place.evaluate((element) =>
    [...element.querySelectorAll("*")].filter((each) => getComputedStyle(each).boxShadow.includes("inset")).map((each) => each.getAttribute("data-translation"))
  );

/** The question about analytics was answered on an earlier visit. */
const answeredBefore = (page, choice = "denied") =>
  page.addInitScript(([key, value]) => localStorage.setItem(key, value), [ANSWER, JSON.stringify({ choice, date: new Date().toISOString() })]);

/** The site in the made-up language, on a page that says it has languages. */
async function inTheLanguage(page, view = "", { answered = true, file = site.file } = {}) {
  if (answered) await answeredBefore(page);
  await sayMoreLanguages(page);
  await speak(page, { file, rulings: site.rulings, languages: languageList({ rulings: !!site.rulings }) });
  await page.goto(`./?lang=${CODE}${view ? `&${view}` : ""}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await expect(site.places(page).first()).toBeVisible();
}

/** `locator`, after checking that it finds exactly one thing. */
async function one(locator, what) {
  await expect(locator, what).toHaveCount(1);
  return locator;
}

/** The place of `card` in the list, by where it stands: a place is found by
 * a text of its card, which the note can put into English. */
async function placeOf(page, card) {
  const found = await one(card.place(page), "the card's place");
  const index = await site.places(page).evaluateAll((all, target) => all.indexOf(target), await found.elementHandle());
  expect(index).toBeGreaterThanOrEqual(0);
  return site.places(page).nth(index);
}

/** The middle of `locator`, after checking that the control is what lies there. */
async function middle(page, locator) {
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

/**
 * Does `action`, which opens the form in a new tab, and hands back what
 * the tab asked for: `at`, the form's address without its fields, and
 * `fields`. The tab's request is stopped before it leaves, like every
 * request to another host (e2e/fixtures.mjs), and the tab is shut.
 */
async function formOpenedBy(page, action) {
  const context = page.context();
  const before = context.elsewhere.length;
  // How the page asks for the tab.
  await page.evaluate(() => {
    if (window.opened) return;
    window.opened = [];
    const open = window.open;
    window.open = function (...how) {
      window.opened.push(how);
      return open.apply(this, how);
    };
  });
  const calls = await page.evaluate(() => window.opened.length);
  const [tab] = await Promise.all([context.waitForEvent("page"), action()]);
  const asked = () => context.elsewhere.slice(before).filter((address) => address.startsWith("https://github.com/"));
  await expect.poll(() => asked().length, { message: "a new tab asked for the form" }).toBe(1);
  await tab.close();
  // A new tab, with "noopener": it gets no handle on the page that opened it.
  const how = await page.evaluate((from) => window.opened.slice(from), calls);
  expect(how).toEqual([[asked()[0], "_blank", "noopener"]]);
  const url = new URL(asked()[0]);
  return { address: asked()[0], at: `${url.origin}${url.pathname}`, fields: Object.fromEntries(url.searchParams) };
}

/** Every attribute of the page that holds something of the form's address. */
const holdingTheForm = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((element) =>
      [...element.attributes].filter((attribute) => /issues\/new|github\.com\/[^/]+\/[^/]+\/issues\/|template=/.test(attribute.value)).map((attribute) => `${element.tagName} ${attribute.name}`)
    )
  );

/** The boxes of every piece of text and every picture in `selectors` of the place, in the window. */
const textBoxes = (place, selectors) =>
  place.evaluate((element, list) => {
    const boxes = [];
    for (const part of list.flatMap((selector) => [...element.querySelectorAll(selector)])) {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        boxes.push(...[...range.getClientRects()].map((rect) => [rect.left, rect.top, rect.right, rect.bottom]));
      }
      for (const picture of part.querySelectorAll("img")) {
        const rect = picture.getBoundingClientRect();
        boxes.push([rect.left, rect.top, rect.right, rect.bottom]);
      }
    }
    return boxes.filter(([left, top, right, bottom]) => right > left && bottom > top);
  }, selectors);

// The room a box takes under its card at most, in the tests' language, whose letters are wide.
const ROOM = 480;

const sides = (area) => [area.x, area.y, area.x + area.width, area.y + area.height];
const meet = ([left, top, right, bottom], [l, t, r, b]) => left < r - 0.5 && l < right - 0.5 && top < b - 0.5 && t < bottom - 0.5;

/** Whether `locator`'s box lies inside the window. */
async function insideWindow(page, locator) {
  const [left, top, right, bottom] = sides(await locator.boundingBox());
  const { width, height } = page.viewportSize();
  return left >= 0 && top >= 0 && right <= width + 0.5 && bottom <= height + 0.5;
}

/**
 * Brings the card's place to where the window has room for a box under it:
 * its top near the window's, or further up, out of the window, where the
 * card is so high that the room under it would not do (a card that fills
 * most of a phone's window).
 */
const roomUnder = (place) =>
  place.evaluate((element, room) => {
    const box = element.getBoundingClientRect();
    window.scrollTo(0, box.top + window.scrollY - Math.min(60, window.innerHeight - room - box.height));
  }, ROOM);

// ---- The page itself, after every test: no error on the console, no
// request for one of the site's own files that failed, and nothing that
// reached an analytics host. The one test that lets a stand-in answer for
// Google's tag reads what was sent itself, so the last is not asked of it.

const STAND_IN = { type: "stand-in", description: "a stand-in answers for Google's tag" };

test.afterEach(async ({ page }, testInfo) => {
  // A test that failed says more than this would.
  if (testInfo.status !== testInfo.expectedStatus) return;
  expect(page.problems.consoleErrors, "console errors").toEqual([]);
  expect(page.problems.ownFailures, "failed requests for the site's own files").toEqual([]);
  if (!testInfo.annotations.includes(STAND_IN)) expect(page.problems.analyticsSent, "requests that reached an analytics host").toEqual([]);
});

// ---- A card's note

for (const card of site.cards) {
  test(`${card.name}: its note names each text that is not the printed edition's, tints it and can show it in English`, async ({ page }, testInfo) => {
    await inTheLanguage(page, card.view);
    const place = await placeOf(page, card);
    // One ⓘ, shut, with a name and a place the box is said from, empty.
    await one(mark(place), "the card's ⓘ");
    await expect(mark(place)).toHaveAccessibleName(ABOUT);
    await expect(mark(place)).toHaveAttribute("aria-expanded", "false");
    const region = page.locator(`[id="${await mark(place).getAttribute("aria-controls")}"]`);
    await expect(region).toHaveAttribute("role", "status");
    await expect(region).toBeEmpty();
    await expect(box(page)).toHaveCount(0);
    expect(await tinted(place), "nothing is tinted while the note is shut").toEqual([]);
    const named = card.rows.map((row) => row.at);
    const before = await place.evaluate((element, selectors) => selectors.map((selector) => element.querySelector(selector).textContent), [...named, ...card.printed]);
    for (const text of before) expect(hasEnglishLetter(text), `shown in the language: ${text}`).toBe(false);

    await roomUnder(place);
    await press(page, mark(place), testInfo);
    await expect(box(page)).toBeVisible();
    await expect(mark(place)).toHaveAttribute("aria-expanded", "true");
    expect(await region.locator(".translation-note").count(), "the box is in the place it is said from").toBe(1);

    // A row for each text that is not the printed edition's: its label,
    // what it is, and a button of its own, named after the text.
    await expect(noteRows(page)).toHaveCount(card.rows.length);
    for (const [index, row] of card.rows.entries()) {
      const shown = noteRows(page).nth(index);
      await expect(shown).toHaveAttribute("data-text", row.key);
      await expect(shown.locator(".translation-note-label")).toHaveText(says(row.kind));
      await expect(shown.locator(".translation-note-what")).toHaveText(says(row.from, row.values));
      await expect(shown.getByRole("button")).toHaveAccessibleName(`${BETTER} ${says(row.kind)}`);
    }
    // Then the sentence, which says that a machine translated the texts
    // only where one of them is a machine's, and the one about the printed
    // texts where the card has some.
    await expect(box(page).locator("p")).toHaveText(card.printed.length ? [sentenceOf(card), PRINTED] : [sentenceOf(card)]);

    // While it is open the texts it names are tinted, and no others.
    expect((await tinted(place)).sort(), "the tinted texts").toEqual(card.rows.map((row) => row.key).sort());
    for (const row of card.rows) await expect(place.locator(row.at)).toHaveAttribute("data-translation", row.key);
    for (const selector of card.printed) expect(await place.locator(selector).getAttribute("data-translation"), `${selector} is printed`).toBe(null);

    // The box lies inside the window and over none of its card's texts.
    expect(await insideWindow(page, box(page)), "the box is inside the window").toBe(true);
    const texts = await textBoxes(place, [...named, ...card.printed]);
    expect(texts.length).toBeGreaterThan(0);
    const sheet = sides(await box(page).boundingBox());
    expect(texts.filter((text) => meet(sheet, text)), "the card's texts under the box").toEqual([]);
    // And the page is no wider than its window with the box open.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "the page's width").toBeLessThanOrEqual(page.viewportSize().width);
    // Neither does the ⓘ.
    const sign = sides(await mark(place).boundingBox());
    expect(texts.filter((text) => meet(sign, text)), "the card's texts under the ⓘ").toEqual([]);

    // "Show the English text" puts the named texts into English, marked as
    // English, and leaves the printed ones as they are.
    await expect(toggle(page)).toHaveText(SHOW);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await press(page, toggle(page), testInfo);
    await expect(toggle(page)).toHaveText(HIDE);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    for (const row of card.rows) {
      const text = place.locator(row.at);
      await expect(text).toHaveAttribute("lang", "en");
      await expect(text).toHaveAttribute("dir", "ltr");
      const english = await text.textContent();
      expect(hasEnglishLetter(english), `in English: ${english}`).toBe(true);
      expect(ofTheLanguage([english]), `nothing of the language is left in: ${english}`).toEqual([]);
    }
    for (const [index, selector] of card.printed.entries()) {
      const text = place.locator(selector);
      await expect(text).toHaveText(before[named.length + index], { useInnerText: false });
      expect(await text.getAttribute("lang"), `${selector} keeps the page's language`).toBe(null);
    }
    expect((await tinted(place)).sort(), "the same texts are tinted in English").toEqual(card.rows.map((row) => row.key).sort());
    // And back.
    await press(page, toggle(page), testInfo);
    await expect(toggle(page)).toHaveText(SHOW);
    const after = await place.evaluate((element, selectors) => selectors.map((selector) => element.querySelector(selector).textContent), [...named, ...card.printed]);
    expect(after).toEqual(before);
    for (const row of card.rows) expect(await place.locator(row.at).getAttribute("lang")).toBe(null);
  });

  test(`${card.name}: each row's button opens the form filled with that row's text, and no element holds the form's address`, async ({ page }, testInfo) => {
    await inTheLanguage(page, card.view);
    const place = await placeOf(page, card);
    await roomUnder(place);
    await press(page, mark(place), testInfo);
    await expect(better(page)).toHaveCount(card.rows.length);
    for (const [index, row] of card.rows.entries()) {
      const button = better(page).nth(index);
      expect(await button.evaluate((element) => element.tagName), "a button, not a link").toBe("BUTTON");
      const form = await formOpenedBy(page, () => press(page, button, testInfo));
      expect(form.at).toBe(FORM);
      expect(form.fields).toEqual({
        template: FORM_FILE,
        title: `[${CODE}] ${card.title}`,
        language: CODE,
        card: String(card.id),
        field: row.key,
        current: row.current,
      });
      expect(form.address.length).toBeLessThan(2000);
      // The note stays open behind the new tab.
      await expect(box(page)).toBeVisible();
    }
    expect(await holdingTheForm(page), "elements that hold the form's address").toEqual([]);
    expect(await page.locator("a[href*='github.com'][href*='new']").count()).toBe(0);
    expect(await box(page).locator("a").count(), "links in the note").toBe(0);
  });
}

test("a card that is printed throughout has no ⓘ, and the list has one for each card that is not", async ({ page }) => {
  await inTheLanguage(page, site.printed.view);
  const place = await placeOf(page, site.printed);
  await expect(mark(place)).toHaveCount(0);
  expect(await place.locator("[data-translation]").count()).toBe(0);
  expect(await place.locator(".translation-note-region").count()).toBe(0);
  // The first cards of the list: as many ⓘ as cards with a text that is not printed.
  await page.goto(`./?lang=${CODE}${site.inTheList.view ? `&${site.inTheList.view}` : ""}`);
  await expect(site.places(page).first()).toBeVisible();
  const first = await site.places(page).evaluateAll((places, among) => places.slice(0, among).map((each) => each.querySelectorAll(".translation-note-mark").length), site.inTheList.among);
  expect(first.length).toBe(site.inTheList.among);
  expect(first.every((count) => count <= 1), "at most one ⓘ on a card").toBe(true);
  expect(first.reduce((sum, count) => sum + count, 0)).toBe(site.inTheList.notes);
  // The marks make the page no wider than its window.
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "the page's width").toBeLessThanOrEqual(page.viewportSize().width);
});

test("a card stands where it stood without a note: the same box, and the first row at the same height", async ({ page }) => {
  const boxes = async () => {
    await page.evaluate(() => document.fonts.ready);
    return site.faces(page).evaluateAll(
      (faces, among) =>
        faces.slice(0, among).map((face) => {
          const box = face.getBoundingClientRect();
          return { left: box.left, top: box.top + window.scrollY, width: box.width, height: box.height };
        }),
      site.inTheList.among
    );
  };
  // The language with every text as the printed edition's: no card has a note.
  const cards = Object.fromEntries(Object.entries(site.file.cards).map(([id, { m, c, ...texts }]) => [id, texts]));
  await inTheLanguage(page, site.inTheList.view, { file: { ...site.file, cards } });
  expect(await page.locator(".translation-note-mark").count()).toBe(0);
  const plain = await boxes();
  expect(plain.length).toBe(site.inTheList.among);
  // The same cards, some with a note.
  await page.unrouteAll({ behavior: "wait" });
  await inTheLanguage(page, site.inTheList.view);
  await expect(page.locator(".translation-note-mark").first()).toBeVisible();
  const noted = await boxes();
  for (const [index, box] of noted.entries()) {
    for (const side of ["left", "width", "height"]) expect(Math.abs(box[side] - plain[index][side]), `card ${index + 1}: ${side} ${box[side]}, without notes ${plain[index][side]}`).toBeLessThan(0.5);
    // The strip is under a card, so the first row has not moved.
    if (plain[index].top === plain[0].top) expect(Math.abs(box.top - plain[index].top), `card ${index + 1}: top ${box.top}, without notes ${plain[index].top}`).toBeLessThan(0.5);
  }
});

test("one note is open at a time, and Escape or a press elsewhere shuts it", async ({ page }, testInfo) => {
  const [first, second] = site.cards.filter((card) => card.view === site.cards[0].view);
  await inTheLanguage(page, first.view);
  const [one_, two] = [await placeOf(page, first), await placeOf(page, second)];
  await roomUnder(one_);
  await press(page, mark(one_), testInfo);
  await expect(box(page)).toHaveCount(1);
  await expect(noteRows(page)).toHaveCount(first.rows.length);
  // The other card's ⓘ: its note, and the first is shut.
  await mark(two).click();
  await expect(mark(one_)).toHaveAttribute("aria-expanded", "false");
  await expect(mark(two)).toHaveAttribute("aria-expanded", "true");
  await expect(box(page)).toHaveCount(1);
  await expect(noteRows(page)).toHaveCount(second.rows.length);
  await page.keyboard.press("Escape");
  await expect(box(page)).toHaveCount(0);
  // A press on the page, away from every control.
  await mark(two).click();
  await expect(box(page)).toHaveCount(1);
  const [x, y] = await page.evaluate(() => {
    const field = document.querySelector("input").getBoundingClientRect();
    return [field.left + 4, field.top + field.height / 2];
  });
  await roomUnder(two);
  if (testInfo.project.use.hasTouch) await page.touchscreen.tap(x, Math.max(2, y - (await page.evaluate(() => window.scrollY))));
  else await page.mouse.click(2, 2);
  await expect(box(page)).toHaveCount(0);
});

// ---- Keyboard and mouse

test("the note by keyboard and mouse", async ({ page, context }, testInfo) => {
  test.skip(!!testInfo.project.use.hasTouch, "a mouse and a keyboard: at the desktop size");
  const card = site.cards[0];
  await inTheLanguage(page, card.view);
  const place = await placeOf(page, card);
  await roomUnder(place);
  const sign = mark(place);
  const focused = (locator) => locator.evaluate((element) => element === document.activeElement);
  // What the page asks for from here on, but for a picture of a card that comes into the window.
  const asked = [];
  page.on("request", (request) => /\.(webp|png|jpe?g|svg)$/.test(new URL(request.url()).pathname) || asked.push(request.url()));

  // 1. Shut at the start.
  await expect(box(page)).toHaveCount(0);
  // 2. The keyboard reaching the ⓘ opens it.
  await sign.evaluate((element) => {
    const stops = [...document.querySelectorAll("a[href], button, input, [tabindex]")].filter((each) => each.tabIndex >= 0 && each.getClientRects().length);
    stops[stops.indexOf(element) - 1].focus();
  });
  await page.keyboard.press("Tab");
  expect(await focused(sign), "Tab reaches the ⓘ").toBe(true);
  await expect(box(page)).toBeVisible();
  // 3, 4. Escape shuts it, and the focus stays on the ⓘ.
  await page.keyboard.press("Escape");
  await expect(box(page)).toHaveCount(0);
  expect(await focused(sign), "the focus is still on the ⓘ").toBe(true);
  // 5. Enter opens it to stay.
  await page.keyboard.press("Enter");
  await expect(box(page)).toBeVisible();
  await expect(sign).toHaveAttribute("aria-expanded", "true");
  // 6, 7. Tab reaches the first row's button, which opens the form.
  await page.keyboard.press("Tab");
  expect(await focused(better(page).first()), "Tab reaches the first button of the note").toBe(true);
  const form = await formOpenedBy(page, () => page.keyboard.press("Enter"));
  expect(form.fields.field).toBe(card.rows[0].key);
  await page.bringToFront();
  // 8. Tab reaches "Show the English text", past the other rows' buttons.
  for (let i = 1; i < card.rows.length; i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await focused(toggle(page)), "Tab reaches the switch to English").toBe(true);
  // 9, 10. It works by keyboard and keeps the focus.
  await page.keyboard.press("Enter");
  await expect(toggle(page)).toHaveText(HIDE);
  await expect(place.locator(card.rows[0].at)).toHaveAttribute("lang", "en");
  expect(await focused(toggle(page)), "the focus stays on the switch").toBe(true);
  await page.keyboard.press("Space");
  await expect(toggle(page)).toHaveText(SHOW);
  expect(await focused(toggle(page))).toBe(true);
  // 11. The note shuts when the keyboard goes on from it. Where the next
  // stop is the next card's ⓘ, that card's note opens for a look, and
  // shuts when the keyboard leaves it.
  await page.keyboard.press("Tab");
  await expect(sign).toHaveAttribute("aria-expanded", "false");
  await expect(place.locator(".translation-note")).toHaveCount(0);
  // 12, 13. It opens while the pointer rests on the ⓘ and shuts after the pointer has left the card.
  await page.evaluate(() => document.activeElement.blur());
  await expect(box(page)).toHaveCount(0);
  const [x, y] = await middle(page, sign);
  await page.mouse.move(x - 60, y - 60);
  await page.mouse.move(x, y, { steps: 4 });
  await expect(box(page)).toBeVisible();
  await expect(sign).toHaveAttribute("aria-expanded", "true");
  await page.mouse.move(2, 2, { steps: 4 });
  await expect(box(page)).toHaveCount(0);
  // 14. Nothing was asked of anyone but the form's tab, which was stopped.
  expect(asked, "requests of the page while the note was used").toEqual([]);
  expect(context.elsewhere.filter((address) => !address.startsWith(`${FORM}?`))).toEqual([]);
  expect(context.analyticsBlocked).toEqual([]);
});

// ---- Touch

test("the note by touch", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "a finger: at the phone's size");
  const card = site.cards[0];
  await inTheLanguage(page, card.view);
  const place = await placeOf(page, card);
  await roomUnder(place);
  const sign = mark(place);
  const tap = async (locator) => {
    const [x, y] = await middle(page, locator);
    await page.touchscreen.tap(x, y);
  };
  // 1. A tap opens it.
  await tap(sign);
  await expect(box(page)).toBeVisible();
  // 2. A tap elsewhere shuts it.
  await page.touchscreen.tap(3, 3);
  await expect(box(page)).toHaveCount(0);
  // 3. A second tap on the ⓘ shuts it.
  await tap(sign);
  await expect(box(page)).toBeVisible();
  await tap(sign);
  await expect(box(page)).toHaveCount(0);
  // 4. The ⓘ is 24px by 24px.
  const { width, height, x, y } = await sign.boundingBox();
  expect([Math.round(width), Math.round(height)]).toEqual([24, 24]);
  // 5. It takes a finger's press in 44px by 44px: at each corner of that area.
  const area = await sign.evaluate((element) => {
    const style = getComputedStyle(element, "::after");
    return { width: parseFloat(style.width), height: parseFloat(style.height), right: parseFloat(style.right), bottom: parseFloat(style.bottom) };
  });
  expect([area.width, area.height]).toEqual([44, 44]);
  const right = x + width - area.right;
  const bottom = y + height - area.bottom;
  for (const [px, py] of [
    [right - 43, bottom - 43],
    [right - 1, bottom - 43],
    [right - 43, bottom - 1],
    [Math.min(right - 1, page.viewportSize().width - 1), bottom - 1],
  ]) {
    await page.touchscreen.tap(px, py);
    await expect(box(page), `a tap at ${Math.round(px)}, ${Math.round(py)} opens the note`).toBeVisible();
    await page.touchscreen.tap(3, 3);
    await expect(box(page)).toHaveCount(0);
  }
});

// ---- For those who do not see the page

test("the box is said from the ⓘ's own place, and each button's name says which text it is for", async ({ page }, testInfo) => {
  const card = site.cards[0];
  await inTheLanguage(page, card.view);
  const place = await placeOf(page, card);
  await roomUnder(place);
  const sign = place.getByRole("button", { name: ABOUT, exact: true });
  await expect(sign).toHaveCount(1);
  await press(page, sign, testInfo);
  const region = page.locator(`[id="${await sign.getAttribute("aria-controls")}"]`);
  // A place that says what comes into it: the box is read when it opens.
  await expect(region).toHaveRole("status");
  const tree = await region.ariaSnapshot();
  for (const row of card.rows) {
    const name = `${BETTER} ${says(row.kind)}`;
    await expect(region.getByRole("button", { name, exact: true })).toHaveCount(1);
    expect(tree).toContain(`button "${name}"`);
    expect(tree).toContain(says(row.from, row.values));
  }
  expect(new Set(await region.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-labelledby")))).size).toBe(card.rows.length + 1);
  expect(tree).toContain(sentenceOf(card));
  expect(tree).toContain(`button "${SHOW}"`);
  // The switch says whether it is on.
  await expect(region.getByRole("button", { name: SHOW, exact: true })).toHaveAttribute("aria-pressed", "false");
  await testInfo.attach("the note's tree", { body: `${await place.getByRole("button", { name: ABOUT }).ariaSnapshot()}\n${tree}`, contentType: "text/plain" });
});

// ---- A first visit, and a low window

for (const [width, height, touch] of [
  [1280, 800, false],
  [1000, 800, false],
  [390, 844, true],
]) {
  test(`on a first visit the ⓘ and every button of its note take a press at their middle, and no press area meets another control at ${width}x${height}`, async ({ page }, testInfo) => {
    test.skip(!!testInfo.project.use.hasTouch !== touch, touch ? "at the phone's size" : "at the desktop size");
    await page.setViewportSize({ width, height });
    // The language is shown by itself, with its line, and the question is not answered.
    await browserAsksFor(page, [CODE, "en"]);
    await sayMoreLanguages(page);
    await speak(page, { file: site.file, rulings: site.rulings, languages: languageList({ rulings: !!site.rulings }) });
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("lang", CODE);
    await expect(page.locator(".consent-banner")).toBeVisible();
    await expect(page.locator(".first-visit")).toBeVisible();
    await expect(site.places(page).first()).toBeVisible();
    const marks = page.locator(".translation-note-mark");
    expect(await marks.count()).toBeGreaterThanOrEqual(site.inTheList.notes);
    for (let index = 0; index < site.inTheList.notes; index++) {
      const sign = marks.nth(index);
      await middle(page, sign);
      // The corners of what takes the press: nothing else that can be pressed lies there.
      const others = await sign.evaluate((element, otherMarks) => {
        const style = getComputedStyle(element, "::after");
        const place = element.getBoundingClientRect();
        const right = place.right - parseFloat(style.right);
        const bottom = place.bottom - parseFloat(style.bottom);
        const [w, h] = [parseFloat(style.width), parseFloat(style.height)];
        const found = [];
        for (const [x, y] of [
          [right - w + 1, bottom - h + 1],
          [right - 1, bottom - h + 1],
          [right - w + 1, bottom - 1],
          [right - 1, bottom - 1],
          [right - w / 2, bottom - h / 2],
        ]) {
          if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) continue;
          const top = document.elementFromPoint(x, y);
          const control = top && top.closest("button, a, input, label");
          if (control && control !== element) found.push(`${control.className || control.tagName} at ${Math.round(x)}, ${Math.round(y)}`);
        }
        // And the boxes of the card's other marks, on every card.
        const area = { left: right - w, right, top: bottom - h, bottom };
        for (const other of otherMarks ? document.querySelectorAll(otherMarks) : []) {
          const box = other.getBoundingClientRect();
          if (box.left < area.right && area.left < box.right && box.top < area.bottom && area.top < box.bottom) found.push(`${other.className} under the press area`);
        }
        return found;
      }, site.otherMarks);
      expect(others, `other controls in the press area of ⓘ ${index + 1}`).toEqual([]);
    }
    // The first note, open: each of its buttons at its middle.
    const place = await placeOf(page, site.cards[0]);
    await roomUnder(place);
    await press(page, mark(place), testInfo);
    await expect(box(page)).toBeVisible();
    expect(await insideWindow(page, box(page)), "the box is inside the window").toBe(true);
    for (let index = 0; index < site.cards[0].rows.length; index++) await middle(page, better(page).nth(index));
    await press(page, toggle(page), testInfo);
    await expect(toggle(page)).toHaveText(HIDE);
    const form = await formOpenedBy(page, () => press(page, better(page).first(), testInfo));
    expect(form.fields.language).toBe(CODE);
    // Nothing was kept for it: the question is still open.
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });
}

test("on a window too low for the box beside its card, the box stays inside the window", async ({ page }, testInfo) => {
  const card = site.cards[0];
  const { width } = page.viewportSize();
  await page.setViewportSize({ width, height: 300 });
  await inTheLanguage(page, card.view);
  const place = await placeOf(page, card);
  await mark(place).scrollIntoViewIfNeeded();
  await mark(place).click();
  await expect(box(page)).toBeVisible();
  expect(await insideWindow(page, box(page)), "the box is inside the window").toBe(true);
  // What does not fit is reached by scrolling the box.
  await toggle(page).scrollIntoViewIfNeeded();
  await press(page, toggle(page), testInfo);
  await expect(toggle(page)).toHaveText(HIDE);
});

// ---- A ruling

test.describe("a ruling in the language", () => {
  test.skip(!site.ruling, "this site has no rulings");
  const rulingsList = (page) => page.locator(".rulings-list .ruling");
  const original = (ruling) => ruling.locator(".ruling-original-button");
  const note = (page) => page.locator(".ruling-note");

  test("every translated ruling has \"English original\" under it, and one press shows the English text beneath its own ruling", async ({ page }, testInfo) => {
    await inTheLanguage(page, site.ruling.view);
    await site.ruling.open(page);
    await expect(rulingsList(page)).toHaveCount(site.ruling.count);
    expect(site.ruling.count).toBeGreaterThan(1);
    const [first, second] = [rulingsList(page).nth(0), rulingsList(page).nth(1)];
    await expect(first.locator("p").first()).toHaveText(madeUp(site.ruling.first.text));
    for (const ruling of [first, second]) {
      await expect(original(ruling)).toHaveText(ORIGINAL);
      await expect(original(ruling)).toHaveAttribute("aria-expanded", "false");
      expect(await ruling.locator("[lang='en']").count()).toBe(0);
    }
    await press(page, original(first), testInfo);
    await expect(original(first)).toHaveAttribute("aria-expanded", "true");
    const text = first.locator(".ruling-original-text p[lang]");
    await expect(text).toHaveText(site.ruling.first.text);
    await expect(text).toHaveAttribute("lang", "en");
    await expect(text).toHaveAttribute("dir", "ltr");
    await expect(first.locator(".ruling-original-line")).toHaveText(OFFICIAL);
    expect(await original(first).getAttribute("aria-controls")).toBe(await first.locator(".ruling-original-text").getAttribute("id"));
    // The translation stays above it, and the second ruling stays shut.
    await expect(first.locator("p").first()).toHaveText(madeUp(site.ruling.first.text));
    await expect(original(second)).toHaveAttribute("aria-expanded", "false");
    expect(await second.locator("[lang='en']").count()).toBe(0);
    // A second press shuts it.
    await press(page, original(first), testInfo);
    await expect(original(first)).toHaveAttribute("aria-expanded", "false");
    expect(await first.locator("[lang='en']").count()).toBe(0);
  });

  test("a translated ruling's note says that it is a translation and has one button, which opens the form filled with the ruling's id", async ({ page }, testInfo) => {
    // In the tests' wide letters the box of a ruling with many sources is
    // higher than the room an 800px window has under the ruling, and then
    // lies over it (src/note/useNote.js). So the window is made higher:
    // what is held is where the box goes when there is room.
    if (!testInfo.project.use.hasTouch) await page.setViewportSize({ width: page.viewportSize().width, height: 1100 });
    await inTheLanguage(page, site.ruling.view);
    await site.ruling.open(page);
    const first = rulingsList(page).first();
    await press(page, first.locator(".ruling-note-mark"), testInfo);
    await expect(note(page)).toBeVisible();
    await expect(note(page).locator(".ruling-note-translation p")).toHaveText(OFFICIAL);
    const button = note(page).locator(".correction-button");
    await expect(button).toHaveCount(1);
    await expect(button).toHaveText(BETTER);
    expect(await button.evaluate((element) => element.tagName)).toBe("BUTTON");
    // The box is inside the window and lies over neither the ruling's text nor "English original".
    expect(await insideWindow(page, note(page))).toBe(true);
    const sheet = sides(await note(page).boundingBox());
    expect(meet(sheet, sides(await first.locator("p").first().boundingBox())), "the note lies over its ruling's text").toBe(false);
    expect(meet(sheet, sides(await original(first).boundingBox())), "the note lies over \"English original\"").toBe(false);
    const form = await formOpenedBy(page, () => press(page, button, testInfo));
    expect(form.at).toBe(FORM);
    expect(form.fields).toEqual({
      template: FORM_FILE,
      title: `[${CODE}] ruling ${site.ruling.first.id}`,
      language: CODE,
      card: site.ruling.first.id,
      field: "ruling",
      current: madeUp(site.ruling.first.text),
    });
    expect(await holdingTheForm(page)).toEqual([]);
  });

  test("a ruling shown in English has neither", async ({ page }) => {
    // The language without its rulings: they are shown in English.
    await answeredBefore(page);
    await sayMoreLanguages(page);
    await speak(page, { file: site.file, languages: languageList({ rulings: false }) });
    await page.goto(`./?lang=${CODE}${site.ruling.view ? `&${site.ruling.view}` : ""}`);
    await expect(page.locator("html")).toHaveAttribute("lang", CODE);
    await site.ruling.open(page);
    const first = rulingsList(page).first();
    await expect(first.locator("p").first()).toHaveText(site.ruling.first.text);
    expect(await page.locator(".ruling-original-button").count()).toBe(0);
    await first.locator(".ruling-note-mark").click();
    await expect(note(page)).toBeVisible();
    expect(await note(page).locator(".correction-button").count()).toBe(0);
    expect(await note(page).locator(".ruling-note-translation").count()).toBe(0);
  });
});

// ---- The footer

test("the footer says how machine translation is marked, with the ⓘ as the icon, and its button opens the form with the language alone", async ({ page }, testInfo) => {
  await inTheLanguage(page, countSite.short);
  const sentence = page.locator(".site-footer .site-translation");
  await expect(sentence).toBeVisible();
  const said = await sentence.evaluate((element) => [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent));
  expect(said.slice(0, 2)).toEqual(FOOTER);
  // The mark is the icon the cards carry, with a name; the character is not typed.
  expect(await sentence.locator("svg").count()).toBe(1);
  await expect(sentence.getByRole("img", { name: ABOUT })).toHaveCount(1);
  expect(await sentence.textContent()).not.toContain("ⓘ");
  const button = sentence.getByRole("button", { name: BETTER, exact: true });
  await expect(button).toHaveCount(1);
  const form = await formOpenedBy(page, () => press(page, button, testInfo));
  expect(form.at).toBe(FORM);
  expect(form.fields).toEqual({ template: FORM_FILE, title: `[${CODE}]`, language: CODE });
  expect(await holdingTheForm(page)).toEqual([]);
});

test("a language without machine translation has no such sentence, and neither has English", async ({ page }) => {
  // The language with every text as the printed edition's: nothing is said of where a text came from.
  const cards = Object.fromEntries(Object.entries(site.file.cards).map(([id, { m, c, ...texts }]) => [id, texts]));
  await inTheLanguage(page, countSite.short, { file: { ...site.file, cards } });
  await expect(page.locator(".site-footer")).toBeVisible();
  expect(await page.locator(".site-translation").count()).toBe(0);
  expect(await page.locator(".translation-note-mark").count()).toBe(0);
  // The interface alone a machine's: the sentence, and still no ⓘ on a card.
  await page.unrouteAll({ behavior: "wait" });
  await speak(page, { file: { ...languageFile(), machine: true }, languages: languageList() });
  await page.goto(`./?lang=${CODE}&${countSite.short}`);
  await expect(page.locator(".site-footer .site-translation")).toBeVisible();
  expect(await page.locator(".translation-note-mark").count()).toBe(0);
  // English.
  await page.goto(`./?${countSite.short}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".site-footer")).toBeVisible();
  expect(await page.locator(".site-translation").count()).toBe(0);
});

// ---- Google's tag

test("Google's tag learns nothing of the language from the note, the English text, a ruling's original or the form's button", async ({ page, context }, testInfo) => {
  const tag = await watchingTag(page, ANALYTICS);
  testInfo.annotations.push(STAND_IN);
  await answeredBefore(page, "granted");
  await inTheLanguage(page, site.cards[0].view, { answered: false });
  const views = () => tag.hits.filter((hit) => hit.en === "page_view").length;
  await expect.poll(views, { message: "the tag's first hit" }).toBe(1);
  const clicks = () => tag.hits.filter((hit) => hit.en === "click");
  const place = await placeOf(page, site.cards[0]);
  await roomUnder(place);
  await press(page, mark(place), testInfo);
  await press(page, toggle(page), testInfo);
  await expect(toggle(page)).toHaveText(HIDE);
  const form = await formOpenedBy(page, () => press(page, better(page).first(), testInfo));
  expect(form.fields.language).toBe(CODE);
  await page.bringToFront();
  await page.keyboard.press("Escape");
  let pressed = 3;
  if (site.ruling) {
    await site.ruling.open(page);
    const first = page.locator(".rulings-list .ruling").first();
    await press(page, first.locator(".ruling-original-button"), testInfo);
    await press(page, first.locator(".ruling-note-mark"), testInfo);
    await formOpenedBy(page, () => press(page, page.locator(".ruling-note .correction-button"), testInfo));
    await page.bringToFront();
    pressed += 4;
  }
  // The stand-in saw every press, and none of them told it of a link.
  await expect.poll(() => clicks().length, { message: "the presses the tag saw" }).toBeGreaterThanOrEqual(pressed);
  expect(clicks().filter((hit) => hit["ep.link_url"])).toEqual([]);
  expect(views(), "no page view for a change of the address").toBe(1);
  expect(ofTheLanguage(tag.sent), "what the tag was sent of the language").toEqual([]);
  expect(tag.sent.filter((text) => /github|issues|template/.test(text))).toEqual([]);
  // The check speaks: a link that held the form's address would have been reported with it.
  await page.evaluate((address) => {
    const link = document.body.appendChild(document.createElement("a"));
    link.href = address;
    link.textContent = "form";
    link.addEventListener("click", (event) => event.preventDefault());
    link.click();
  }, form.address);
  await expect.poll(() => clicks().filter((hit) => (hit["ep.link_url"] || "").includes("issues/new")).length).toBe(1);
  expect(ofTheLanguage(tag.sent).length).toBeGreaterThan(0);
  expect(context.elsewhere.filter((address) => !address.startsWith(`${FORM}?`))).toEqual([]);
});
