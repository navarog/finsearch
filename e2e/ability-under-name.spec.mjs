// The tags behind a card's name reach over the ability's column, and a tall
// column begins beside them: its first line, the heading, lay on a tag. In
// English on four cards whose column is as tall as the card, and in every
// other language on more, wherever its words take a line more than the
// English ones. A column that would lie on the name now comes clear of it
// without a smaller letter where the card has the room: the column comes
// down where it has room under it, else the name gives way to the left with
// its tags and latin name, and where neither can be the column's words take
// a smaller letter (fitAbility in src/card/Card.jsx).
//
// English and every language the site ships are tried on every entry:
// e2e/languages.site.mjs says which languages those are, so a language that
// comes later is tried with them. Beside them stand cards in made-up words
// that live in this file, each a language (e2e/made-up-language.mjs answers
// for its file) that says nothing but that one card: a heading with more
// lines than any language has, a second box with a line more than any
// language has, and one for each thing the two moves do and must not do.
// Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { CODE, speak } from "./made-up-language.mjs";
// How an ability stands to the card's name and to the rest of its card, by the layout.
import { settled, standing, standingOfEach } from "./standing.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
// A card on the page is told by its latin name, which no language changes.
const nameOf = Object.fromEntries(cards.map((card) => [card.latin, card.name]));
const entryNamed = (name) => cards.find((card) => card.name === name);
const TAGS = ["Predator", "Bioluminescent", "Camouflage", "Electric", "Venomous"];
const tagsOf = (card) => TAGS.reduce((sum, tag) => sum + (card[tag] || 0), 0);
const MOST_TAGS = Math.max(...cards.map(tagsOf));

/** Every entry, in the language of `lang` ("" is English), all drawn and at rest. */
const everyEntry = async (page, lang) => {
  await page.goto(lang ? `./?lang=${lang}` : "./");
  const shown = page.locator(".cards-container .card");
  await expect(shown.first()).toBeVisible();
  // The list shows thirty entries more each time its end is reached.
  const toTheEnd = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return shown.count();
  };
  await expect.poll(toTheEnd, { intervals: [100], timeout: 30_000, message: "the entries drawn" }).toBe(cards.length);
  await settled(page);
  return standingOfEach(shown);
};

/** What `all` says of `what`, by the card's English name. Nothing: {}. */
const onTheCards = (all, what) => Object.fromEntries(all.filter((one) => one[what].length).map((one) => [nameOf[one.latin], one[what]]));

// ---- Every language the site has

// The entries on which the column or the name stands otherwise in English
// than before either gave way to the other: the four whose column is as
// tall as the card at 1280x800, each with two tags behind its name. Every
// other English card is drawn as it was.
const MOVE_IN_ENGLISH = ["Fanfin Anglerfish", "Ghostly Seadevil", "Prickly Anglerfish", "Striated Frogfish"];

for (const lang of ["", ...ships.languages.map((language) => language.code)]) {
  test(`${lang || "en"}: nothing of an ability lies on the card's name, on any entry`, async ({ page }) => {
    test.slow();
    const all = await everyEntry(page, lang);
    if (lang) await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}\\b`, "i"));
    expect(all.length, "entries looked at").toBe(cards.length);
    expect(onTheCards(all, "onTheName"), "on the name, the latin name or a tag").toEqual({});
    // Nor has a column that came down, or a name that gave way, come to lie on anything else.
    expect(onTheCards(all, "outside"), "outside its box or the card").toEqual({});
    expect(onTheCards(all, "under"), "under the symbol for all players").toEqual({});
    expect(onTheCards(all, "onAMark"), "on a mark at the card's foot").toEqual({});
    expect(onTheCards(all, "nameOn"), "the name on the cost or the zones, or outside the card").toEqual({});
    if (!lang) {
      const moved = all.filter((one) => one.lower || one.aside).map((one) => nameOf[one.latin]);
      expect(moved.sort(), "the English cards on which the column or the name moved").toEqual(MOVE_IN_ENGLISH);
    }
    expectHealthyPage(page);
  });
}

// ---- Made-up words

const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
/**
 * The card `name` in a language that says nothing but this: `ability` for
 * its ability (its English one where none is given) and `texts` for texts
 * of the interface, a heading say.
 */
const inMadeUpWords = async (page, name, { ability = entryNamed(name).ability, texts = {} } = {}) => {
  await speak(page, { file: { language: CODE, texts, cards: { [entryNamed(name).id]: { ability } } } });
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(name)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  const card = page.locator(".cards-container .card").filter({ has: page.locator(".title", { hasText: exactly(name) }) });
  await expect(card).toBeVisible();
  await settled(page);
  return card;
};

/** Nothing of the ability lies where it must not, and the name has not come to lie on anything. */
const expectClear = (ability) => {
  expect(ability.onTheName, "on the name, the latin name or a tag").toEqual([]);
  expect(ability.outside, "outside its box or the card").toEqual([]);
  expect(ability.under, "under the symbol for all players").toEqual([]);
  expect(ability.onAMark, "on a mark at the card's foot").toEqual([]);
  expect(ability.nameOn, "the name on the cost or the zones, or outside the card").toEqual([]);
};

/** On how many lines the heading of the card's ability stands. */
const headingLines = (card) =>
  card.locator(".ability-container .ability-text.bold").evaluate((heading) => {
    const range = document.createRange();
    range.selectNodeContents(heading);
    return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
  });

// A hundredth of the card's width stays free between the column and the
// name. The look: with each nine tenths of that nearer to where it stood,
// they still do not meet.
const ALMOST_THE_AIR = 0.9;

test("a heading with more lines than any language has comes down under the tags, at the full letter", async ({ page }) => {
  // A card with as many tags behind its name as any card has, and without
  // the symbol for all players. The headings of the languages have two
  // lines at most; this one has four.
  const name = "Tasseled Scorpionfish";
  expect(tagsOf(entryNamed(name)), "tags behind the name").toBe(MOST_TAGS);
  expect(entryNamed(name).ability).not.toContain("[AllPlayers]");
  const card = await inMadeUpWords(page, name, { texts: { "GAME END:": "LOREM IPSUM DOLOR SIT AMET CONSECTETUR ADIPISCING:" } });
  expect(await headingLines(card), "lines of the heading").toBeGreaterThan(2);
  // The test's own ground: where the column stood, its heading lies on the tags.
  expect((await standing(card, { whereItStood: true })).onTheName, "on the name where the column stood").not.toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.letter, "the letter the column took").toBe("");
  expect(ability.lower, "how far the column came down").not.toBe("");
  expect(ability.aside, "how far the name went left").toBe("");
  expect((await standing(card, { nearer: ALMOST_THE_AIR })).onTheName, "on the name, were the column almost a hundredth higher").toEqual([]);
  expectHealthyPage(page);
});

test("a second box with a line more than any language has keeps clear of the name", async ({ page }) => {
  // An ability of two boxes whose column is as tall as the card in English,
  // on a card with two tags behind its name. Its second box has five lines
  // at the full letter; no language's has more than four.
  const card = await inMadeUpWords(page, "Prickly Anglerfish", {
    ability: "[FishEgg] also, if [PurpleCoral][PurpleCoral][PurpleCoral] lorem ipsum dolor sit amet lorem ipsum dolor sit: [DrawCard]",
  });
  // The test's own ground: at the full letter the column is taller than the card, and its heading lies on a tag.
  const atTheFullLetter = await standing(card, { atTheFullLetter: true, whereItStood: true });
  expect(atTheFullLetter.outside, "outside at the full letter").not.toEqual([]);
  expect(atTheFullLetter.onTheName, "on the name at the full letter").not.toEqual([]);
  // And at the letter that holds the column inside the card, the heading still lies on the tag where the name stood.
  expect((await standing(card, { whereItStood: true })).onTheName, "on the name where the name stood").not.toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(Number(ability.letter), "the letter the column took").toBeGreaterThan(0);
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  expectHealthyPage(page);
});

// A column of one box that the card has room under: the words in brackets
// take a line more than the English ones, as they do in several languages.
const WITH_ROOM_UNDER = ["Variegated Lizardfish", { ability: "3 [Wave] if [AnyCoral][AnyCoral][AnyCoral][AnyCoral][AnyCoral] (lorem ipsum dolor sit amet lorem ipsum 5)" }];

test("where the card has room under the column, the column comes down and the name keeps its place", async ({ page }) => {
  const card = await inMadeUpWords(page, ...WITH_ROOM_UNDER);
  // The test's own ground: where the column stood, its heading lies on a tag.
  expect((await standing(card, { whereItStood: true })).onTheName, "on the name where the column stood").not.toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.letter, "the letter the column took").toBe("");
  expect(ability.lower, "how far the column came down").not.toBe("");
  expect(ability.aside, "how far the name went left").toBe("");
  expect((await standing(card, { nearer: ALMOST_THE_AIR })).onTheName, "on the name, were the column almost a hundredth higher").toEqual([]);
  expectHealthyPage(page);
});

test("a column that would come down onto a mark at the card's foot stays, and the name gives way", async ({ page }) => {
  // The card and the words of the test before, where the column comes down.
  // Here the expansion's mark stands higher than the site draws it: under
  // the column's last line where the column stood, and where that line
  // would come down to.
  await page.addInitScript(() => {
    const higher = new CSSStyleSheet();
    higher.replaceSync(".cards-container .card .expansion-logo { bottom: 5.4cqw; }");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, higher];
  });
  const card = await inMadeUpWords(page, ...WITH_ROOM_UNDER);
  // The test's own ground: where the column stood, its heading lies on a tag and nothing of it on the mark.
  const stood = await standing(card, { whereItStood: true });
  expect(stood.onTheName, "on the name where the column stood").not.toEqual([]);
  expect(stood.onAMark, "on the mark where the column stood").toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.letter, "the letter the column took").toBe("");
  expect(ability.lower, "how far the column came down").toBe("");
  expect(ability.aside, "how far the name went left").not.toBe("");
  expectHealthyPage(page);
});

// The shape of the four English cards that move: two boxes that fill the
// card from its top to its foot, and two tags behind the name.
const AS_TALL_AS_THE_CARD = ["Prickly Anglerfish", { ability: "[FishEgg] also, if [PurpleCoral][PurpleCoral][PurpleCoral] lorem ipsum dolor: [DrawCard]" }];

test("a column as tall as the card cannot come down: the name gives way, at the full letter", async ({ page }) => {
  const card = await inMadeUpWords(page, ...AS_TALL_AS_THE_CARD);
  // The test's own ground: where the name stood, the heading lies on a tag.
  expect((await standing(card, { whereItStood: true })).onTheName, "on the name where the name stood").not.toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.letter, "the letter the column took").toBe("");
  expect(ability.lower, "how far the column came down").toBe("");
  expect(ability.aside, "how far the name went left").not.toBe("");
  expect((await standing(card, { nearer: ALMOST_THE_AIR })).onTheName, "on the name, were the name almost a hundredth further right").toEqual([]);
  expectHealthyPage(page);
});

test("a name that has no room to give way keeps its place, and the column's words take a smaller letter", async ({ page }) => {
  // A name that fills its row, with as many tags as any card has, and a
  // cost of three symbols left of it; the same two boxes as tall as the card.
  const name = "Whitemargin Stargazer";
  expect(tagsOf(entryNamed(name)), "tags behind the name").toBe(MOST_TAGS);
  const card = await inMadeUpWords(page, name, {
    ability: "[FishEgg] also, if [PurpleCoral][PurpleCoral][PurpleCoral] lorem ipsum dolor: [DrawCard]",
  });
  // The test's own ground: at the full letter the heading lies on the tags.
  expect((await standing(card, { atTheFullLetter: true, whereItStood: true })).onTheName, "on the name at the full letter").not.toEqual([]);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.aside, "how far the name went left").toBe("");
  expect(Number(ability.letter), "the letter the column took").toBeGreaterThan(0);
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  expectHealthyPage(page);
});

test("a column whose long word had to be broken comes clear of the name like any other", async ({ page }) => {
  // Words that no letter holds on a line, six of them: the smallest letter
  // and the broken words make a column that reaches up beside the tags.
  const word = "loremipsumdolorsitametconsecteturadipiscingelit";
  const card = await inMadeUpWords(page, "Stoplight Loosejaw", { ability: `[SchoolFeederMove][SchoolFeederMove] ${Array(6).fill(word).join(" ")}` });
  // The test's own ground: a word was broken, and where the name stood the column lies on the tags.
  const stood = await standing(card, { whereItStood: true });
  expect(stood.brokeAWord, "a word of the column was broken").toBe(true);
  expect(stood.onTheName, "on the name where the name stood").not.toEqual([]);
  expectClear(await standing(card));
  expectHealthyPage(page);
});

test("after a change of the window's width the column and the name stand as on a page opened at that width", async ({ page }) => {
  // How far either moved is measured in pixels of the card as wide as it
  // was: a card of another width needs another measure.
  for (const [moved, name, words] of [
    ["lower", ...WITH_ROOM_UNDER],
    ["aside", ...AS_TALL_AS_THE_CARD],
  ]) {
    const { width, height } = page.viewportSize();
    const card = await inMadeUpWords(page, name, words);
    const before = parseFloat((await standing(card))[moved]);
    await page.setViewportSize({ width: width - 60, height });
    await settled(page);
    const changed = await standing(card);
    expectClear(changed);
    // The test's own ground: the narrower card needs another measure.
    expect(Math.abs(parseFloat(changed[moved]) - before), `pixels between the two widths' ${moved}`).toBeGreaterThan(0.1);
    await page.reload();
    await expect(card).toBeVisible();
    await settled(page);
    const opened = await standing(card);
    expectClear(opened);
    expect(Math.abs(parseFloat(changed[moved]) - parseFloat(opened[moved])), `pixels between ${moved} after the change and on a page opened so`).toBeLessThan(0.05);
    await page.setViewportSize({ width, height });
  }
  expectHealthyPage(page);
});
