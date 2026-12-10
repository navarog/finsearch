// A card's name has a place of its own, made for the English names: two
// lines at most, each no wider than the place. A name in another language
// can be longer. One of three lines set the latin name down onto the fish's
// picture, which is drawn over it; a word wider than the place stood off the
// card's middle. Such a name now takes a smaller letter, a step at a time,
// until it is no taller than two lines of the full letter and no word of it
// is wider than its place (fitName in src/card/Card.jsx). So the latin name
// never stands lower than under an English name of two lines, and the
// English names, which fit as they are, keep their letter.
//
// English and every language the site ships are tried on every entry:
// e2e/languages.site.mjs says which languages those are, so a language that
// comes later is tried with them. Beside them stand cards in made-up words
// that live in this file, each a language (e2e/made-up-language.mjs answers
// for its file) that says nothing but one card's name: a name of more lines
// than any language has, with as many tags behind it as any card has and
// with none, and a name of one word wider than its place. A name is fitted
// on a page opened in its language, after a change of the window's width,
// and when its language is picked on the page.
// Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { CODE, sayMoreLanguages, speak } from "./made-up-language.mjs";
// How a name stands to its place, to the fish's picture and to the rest of its card, by the layout.
import { settled, standing, standingOfEveryEntry } from "./standing.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
// A card on the page is told by its latin name, which no language changes.
const nameOf = Object.fromEntries(cards.map((card) => [card.latin, card.name]));
const entryNamed = (name) => cards.find((card) => card.name === name);
const TAGS = ["Predator", "Bioluminescent", "Camouflage", "Electric", "Venomous"];
const tagsOf = (card) => TAGS.reduce((sum, tag) => sum + (card[tag] || 0), 0);
const MOST_TAGS = Math.max(...cards.map(tagsOf));

// How far the latin name's line ends under the top of the fish's picture on
// a card whose name has two lines of the full letter, in hundredths of the
// card's width: the name's row begins 3.5 from the card's top, two lines of
// the name take 5.8 each and the latin name 5, and the picture begins at 19
// (Card.scss). The English names of two lines stand so, and no name in any
// language may set the latin name lower.
const UNDER_TWO_LINES = 3.5 + 2 * 5.8 + 5 - 19;
// What a card's width in whole pixels can add to that.
const ROUNDING = 0.05;
// The smallest letter a name takes, of the full one (SMALLEST_LETTER in Card.jsx).
const SMALLEST = 0.6;

/** What `all` says of `what`, by the card's English name. Nothing: {}. */
const onTheCards = (all, what) => Object.fromEntries(all.filter((one) => one[what].length).map((one) => [nameOf[one.latin], one[what]]));

/** Nothing of the name's row lies where it must not, and nothing of the ability on the row. */
const expectRowClear = (all) => {
  expect(onTheCards(all, "nameOutOfPlace"), "lines of a name that reach out of the name's place").toEqual({});
  expect(onTheCards(all, "nameOn"), "the name, the latin name or a tag on the cost or the zones, or outside the card").toEqual({});
  expect(onTheCards(all, "onTheName"), "the ability's column on the name, the latin name or a tag").toEqual({});
  expect(onTheCards(all, "tagsOn"), "a tag on a line of the name or of the latin name").toEqual({});
};

// ---- Every language the site has

for (const lang of ["", ...ships.languages.map((language) => language.code)]) {
  test(`${lang || "en"}: no name sets the latin name under the fish's picture or leaves its place, on any entry`, async ({ page }) => {
    test.slow();
    const all = await standingOfEveryEntry(page, lang);
    if (lang) await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}\\b`, "i"));
    expect(all.length, "entries looked at").toBe(cards.length);
    // No latin name stands further under the picture than under a name of two lines of the full letter.
    const lower = all.filter((one) => one.latinUnder > UNDER_TWO_LINES + ROUNDING).map((one) => [nameOf[one.latin], one.latinUnder]);
    expect(Object.fromEntries(lower), "latin names further under the picture than under two lines, by the hundredths of the card's width").toEqual({});
    expectRowClear(all);
    // A tag stands behind the end of the name's first line, and no lower than that line.
    const tagged = all.filter((one) => one.tagsBehind !== null);
    expect(tagged.length, "entries with a tag behind the name").toBeGreaterThan(100);
    const astray = tagged.filter((one) => one.tagsBehind < 0 || one.tagsLower > 0.5).map((one) => [nameOf[one.latin], [one.tagsBehind, one.tagsLower]]);
    expect(Object.fromEntries(astray), "tags that do not stand behind the name's first line").toEqual({});
    // No name takes a letter under the smallest, and none had to be broken.
    const smaller = all.filter((one) => one.nameLetter);
    expect(smaller.filter((one) => !(Number(one.nameLetter) >= SMALLEST && Number(one.nameLetter) < 1)).map((one) => nameOf[one.latin]), "names with a letter that is not a smaller one").toEqual([]);
    expect(all.filter((one) => one.nameBrokeAWord).map((one) => nameOf[one.latin]), "names with a broken word").toEqual([]);
    if (!lang) {
      // English is as it was: every name at the full letter, and the furthest latin name where two lines set it.
      expect(smaller.map((one) => nameOf[one.latin]), "the English names with a smaller letter").toEqual([]);
      expect(Math.max(...all.map((one) => one.latinUnder)), "the furthest an English latin name ends under the picture's top").toBeCloseTo(UNDER_TWO_LINES, 1);
      expect(Math.max(...all.map((one) => one.nameLines)), "the lines of the longest English name").toBe(2);
    }
    expectHealthyPage(page);
  });
}

// ---- Made-up words

const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
/**
 * The card whose English name is `name`, in a language that says nothing
 * but this: `words` for its name. The card is found by its latin name.
 */
const namedInMadeUpWords = async (page, name, words) => {
  const entry = entryNamed(name);
  await speak(page, { file: { language: CODE, texts: {}, cards: { [entry.id]: { name: words } } } });
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(entry.latin)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  const card = page.locator(".cards-container .card").filter({ has: page.locator(".latin", { hasText: exactly(entry.latin) }) });
  await expect(card).toHaveCount(1);
  await expect(card.locator(".title")).toContainText(words);
  await settled(page);
  return card;
};

/** The name fits its place and its row lies on nothing; the tags stand behind its first line. */
const expectFitted = (name) => {
  expect(name.latinUnder, "hundredths of the card's width the latin name ends under the picture's top").toBeLessThanOrEqual(UNDER_TWO_LINES + ROUNDING);
  expect(name.nameOutOfPlace, "lines of the name that reach out of its place").toEqual([]);
  expect(name.nameOn, "the name, the latin name or a tag on the cost or the zones, or outside the card").toEqual([]);
  expect(name.onTheName, "the ability's column on the name, the latin name or a tag").toEqual([]);
  expect(name.outside, "the ability outside its box or the card").toEqual([]);
  expect(name.tagsOn, "a tag on a line of the name or of the latin name").toEqual([]);
  if (name.tagsBehind !== null) {
    expect(name.tagsBehind, "hundredths of the card's width from the end of the first line to the first tag").toBeGreaterThanOrEqual(0);
    expect(name.tagsLower, "pixels a tag reaches under the first line's foot").toBeLessThanOrEqual(0.5);
  }
};

// Twelve words that take four lines of the full letter; no language's name takes more than three.
const MANY_LINES = "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor";

for (const [which, name, tags] of [
  ["as many tags behind it as any card has", "Tasseled Scorpionfish", MOST_TAGS],
  ["no tag behind it", "Tomato Clownfish", 0],
]) {
  test(`a name of more lines than any language has, with ${which}, takes a smaller letter and keeps the latin name off the picture`, async ({ page }) => {
    expect(tagsOf(entryNamed(name)), "tags behind the name").toBe(tags);
    const card = await namedInMadeUpWords(page, name, MANY_LINES);
    // The test's own ground: at the full letter the name has more than three lines, and the latin name stands on the picture.
    const full = await standing(card, { atTheFullName: true });
    expect(full.nameLines, "lines of the name at the full letter").toBeGreaterThan(3);
    expect(full.latinUnder, "hundredths the latin name ends under the picture's top at the full letter").toBeGreaterThan(UNDER_TWO_LINES + 5);
    const fitted = await standing(card);
    expectFitted(fitted);
    expect(Number(fitted.nameLetter), "the letter the name took").toBeGreaterThanOrEqual(SMALLEST);
    expect(Number(fitted.nameLetter), "the letter the name took").toBeLessThan(1);
    expect(fitted.nameBrokeAWord, "a word of the name was broken").toBe(false);
    expect(fitted.tagsBehind === null ? 0 : 1, "whether tags stand behind the name").toBe(tags ? 1 : 0);
    expectHealthyPage(page);
  });
}

test("a name of one word wider than the name's place takes a smaller letter until the word fits", async ({ page }) => {
  // A card with a tag behind its name. Twenty-eight letters: wider than the place at the full letter, not at the smallest.
  const card = await namedInMadeUpWords(page, "Longnose Hawkfish", "Loremipsumdolorsitametconsec");
  // The test's own ground: at the full letter the word reaches out of the name's place.
  const full = await standing(card, { atTheFullName: true });
  expect(full.nameLines, "lines of the name at the full letter").toBe(1);
  expect(full.nameOutOfPlace, "out of the name's place at the full letter").not.toEqual([]);
  const fitted = await standing(card);
  expectFitted(fitted);
  expect(fitted.nameLines, "lines of the name").toBe(1);
  expect(Number(fitted.nameLetter), "the letter the name took").toBeGreaterThanOrEqual(SMALLEST);
  expect(Number(fitted.nameLetter), "the letter the name took").toBeLessThan(1);
  expect(fitted.nameBrokeAWord, "a word of the name was broken").toBe(false);
  expectHealthyPage(page);
});

test("a word that the smallest letter does not hold either is broken, and none of the name leaves its place", async ({ page }) => {
  // Forty-six letters without a place to break.
  const card = await namedInMadeUpWords(page, "Longnose Hawkfish", "Loremipsumdolorsitametconsecteturadipiscingelit");
  // The test's own ground: at the full letter the word reaches out of the name's place.
  expect((await standing(card, { atTheFullName: true })).nameOutOfPlace, "out of the name's place at the full letter").not.toEqual([]);
  const fitted = await standing(card);
  expectFitted(fitted);
  expect(Number(fitted.nameLetter), "the letter the name took").toBe(SMALLEST);
  expect(fitted.nameBrokeAWord, "a word of the name was broken").toBe(true);
  expect(fitted.nameLines, "lines of the name").toBeGreaterThan(1);
  expectHealthyPage(page);
});

test("after a change of the window's width the name and its tags stand as on a page opened at that width", async ({ page }) => {
  // The tags' place is measured from the name's first line as it is drawn:
  // a card of another width, or a name at another letter, needs another measure.
  const { width, height } = page.viewportSize();
  const card = await namedInMadeUpWords(page, "Tasseled Scorpionfish", MANY_LINES);
  const before = await standing(card);
  // A fit begins at the full letter. The test's own ground: the name needs a
  // letter over the smallest, and the smallest is written onto it, as a fit
  // at a width where it was needed would have left it. It must not stay.
  expect(Number(before.nameLetter), "the letter the name took").toBeGreaterThan(SMALLEST);
  await card.locator(".title").evaluate((title, letter) => title.style.setProperty("--name-letter", letter), SMALLEST);
  await page.setViewportSize({ width: width - 60, height });
  await settled(page);
  const changed = await standing(card);
  expectFitted(changed);
  await page.reload();
  await expect(card).toBeVisible();
  await settled(page);
  const opened = await standing(card);
  expectFitted(opened);
  expect(changed.nameLetter, "the letter after the change and on a page opened so").toBe(opened.nameLetter);
  expect(changed.nameLetter, "the letter before the change and after it").toBe(before.nameLetter);
  expect(Math.abs(changed.tagsBehind - opened.tagsBehind), "hundredths between the tags' place after the change and on a page opened so").toBeLessThan(0.05);
  expectHealthyPage(page);
});

/** Picks `code` in the page's language picker; the page is not loaded again for it. */
const pickLanguage = async (page, code) => {
  await page.locator(".language-button").click();
  const row = page.locator(`.language-panel .language-all .language-row[data-code="${code}"]`);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page.locator("html")).toHaveAttribute("lang", code);
  await settled(page);
};

test("a name is fitted when its language is picked on the page, and has the full letter again when English is picked", async ({ page }) => {
  const entry = entryNamed("Tomato Clownfish");
  await sayMoreLanguages(page);
  await speak(page, { file: { language: CODE, texts: {}, cards: { [entry.id]: { name: MANY_LINES } } } });
  await page.goto(`./?find=${encodeURIComponent(entry.latin)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const card = page.locator(".cards-container .card").filter({ has: page.locator(".latin", { hasText: exactly(entry.latin) }) });
  await expect(card).toHaveCount(1);
  await settled(page);
  const english = await standing(card);
  expect(english.nameLetter, "the English name's letter").toBe("");
  // The card that stands there gets the made-up words: it is the same card, and it is fitted.
  await pickLanguage(page, CODE);
  await expect(card.locator(".title")).toContainText(MANY_LINES);
  const picked = await standing(card);
  expectFitted(picked);
  expect(Number(picked.nameLetter), "the letter the name took").toBeGreaterThanOrEqual(SMALLEST);
  expect(Number(picked.nameLetter), "the letter the name took").toBeLessThan(1);
  // And the English name after it stands as it stood: no letter is left on it.
  await pickLanguage(page, "en");
  await expect(card.locator(".title")).toContainText(entry.name);
  const again = await standing(card);
  expect(again.nameLetter, "the English name's letter after the pick").toBe("");
  expect([again.nameLines, again.latinUnder, again.tagsBehind], "the English name's lines and where the latin name ends").toEqual([english.nameLines, english.latinUnder, english.tagsBehind]);
  expectHealthyPage(page);
});
