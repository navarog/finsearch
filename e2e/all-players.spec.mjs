// The symbol for "all players" stands at the foot of an ability's column
// (.AllPlayers in src/card/Card.scss), and the box that holds the ability in
// the column's middle. In English the box's last line ends just over the
// symbol. Words that take a line more make the box taller, and its last
// line lay under the symbol: half of the German "auf jeden" was hidden. A
// column whose box reaches under the symbol now keeps the symbol's room
// free under the box, so the box stands higher. A box that would come to
// lie on the card's name there (on the tags behind the name), or that is
// too tall for the column and that room, takes a smaller letter
// (fitAbility in src/card/Card.jsx).
//
// English and every language the site ships are tried, each on every card
// that has the symbol: e2e/languages.site.mjs says which languages those
// are, so a language that comes later is tried with them. Beside them
// stand three abilities in made-up words that live in this file, with more
// lines than any language has there today: one that the room alone holds,
// one that would lie on the tags behind the name, and one that is too tall
// for the column. Each is a language (e2e/made-up-language.mjs answers for
// its file) that says nothing but that one ability. Runs at 1280x800 and
// 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { CODE, speak } from "./made-up-language.mjs";
// How an ability stands to the players symbol and to the card's name, by the layout.
import { settled, standing } from "./standing.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
// The symbol as an ability's text names it, which is also how the search
// field names it: the text finds the cards that have it, in any language.
const SYMBOL = "[AllPlayers]";
const WITH_THE_SYMBOL = cards.filter((card) => card.ability?.includes(SYMBOL));
// A card on the page is told by its latin name, which no language changes.
const nameOf = Object.fromEntries(cards.map((card) => [card.latin, card.name]));
const entryNamed = (name) => cards.find((card) => card.name === name);

/** The cards with the symbol, in the language of `lang` ("" is English), all drawn and at rest. */
const cardsWithTheSymbol = async (page, lang) => {
  await page.goto(`./?${lang ? `lang=${lang}&` : ""}find=${encodeURIComponent(SYMBOL)}`);
  const shown = page.locator(".cards-container .card");
  await expect(shown.first()).toBeVisible();
  // The list shows thirty entries more each time its end is reached.
  const toTheEnd = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return shown.count();
  };
  await expect.poll(toTheEnd, { intervals: [100], message: "the cards the symbol finds" }).toBe(WITH_THE_SYMBOL.length);
  await settled(page);
  return shown;
};

/** What `found` says of `what` on the cards of `shown`, by the card's English name. Nothing: {}. */
const onTheCards = async (shown, what) => {
  const all = await Promise.all((await shown.all()).map((card) => standing(card)));
  return Object.fromEntries(all.filter((one) => one[what].length).map((one) => [nameOf[one.latin], one[what]]));
};

// ---- Every language the site has

for (const lang of ["", ...ships.languages.map((language) => language.code)]) {
  test(`${lang || "en"}: no line and no symbol of an ability lies under the symbol for all players`, async ({ page }) => {
    const shown = await cardsWithTheSymbol(page, lang);
    if (lang) await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}\\b`, "i"));
    expect(await onTheCards(shown, "under"), "under the symbol").toEqual({});
    // Nor has a box that stands higher for the symbol come to lie on the card's name.
    expect(await onTheCards(shown, "onTheName"), "on the card's name").toEqual({});
    expectHealthyPage(page);
  });
}

// ---- Made-up words

const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
/** The card `name` with `ability` for its ability, in a language that says nothing else. */
const inMadeUpWords = async (page, name, ability) => {
  await speak(page, { file: { language: CODE, cards: { [entryNamed(name).id]: { ability } } } });
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(name)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  const card = page.locator(".cards-container .card").filter({ has: page.locator(".title", { hasText: exactly(name) }) });
  await expect(card).toBeVisible();
  await settled(page);
  return card;
};

test("a box with a line more than any language has stands higher, at the full letter, and nothing of it lies under the symbol", async ({ page }) => {
  // Words over the symbol that take a line more than "on each" does: a box
  // that the column holds over the symbol's room at the full letter.
  const card = await inMadeUpWords(page, "Giant Oarfish", `(lorem ipsum) [FishEgg][ArrowDown][FlipperBlue] dolor sit amet consectetur ${SYMBOL}`);
  const ability = await standing(card);
  // The test's own ground: in the column's middle the last line would lie under the symbol.
  expect(ability.inTheMiddle, "pixels of the last line under the symbol, were the box in the middle").toBeGreaterThan(2);
  expect(ability.under).toEqual([]);
  expect(ability.onTheName).toEqual([]);
  expect(ability.outside).toEqual([]);
  expect(ability.letter, "the letter the column took").toBe("");
  expectHealthyPage(page);
});

test("a box that would lie on the tags behind the name where it stands higher takes a smaller letter", async ({ page }) => {
  // The same on a card with three tags behind its name, which reach over
  // the ability's column, and with the symbol that makes the box tallest.
  const card = await inMadeUpWords(page, "Bearded Seadevil", `(lorem ipsum) [FishEgg][ArrowDown][FishLengthSmall] dolor sit amet consectetur ${SYMBOL}`);
  // The test's own ground: at the full letter the box lies on a tag.
  expect((await standing(card, { atTheFullLetter: true })).onTheName, "on the name at the full letter").not.toEqual([]);
  const ability = await standing(card);
  expect(ability.under).toEqual([]);
  expect(ability.onTheName).toEqual([]);
  expect(ability.outside).toEqual([]);
  expect(Number(ability.letter), "the letter the column took").toBeGreaterThan(0);
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  expectHealthyPage(page);
});

test("a box too tall for the column and the symbol's room takes a smaller letter, and nothing of it lies under the symbol", async ({ page }) => {
  // Words that take several lines more, on a card with no tag behind its
  // name: at the full letter this box reaches out at the column's top.
  const card = await inMadeUpWords(page, "Haddock", `(lorem ipsum) [DrawCard] dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ${SYMBOL}`);
  // The test's own ground: at the full letter the box reaches out at the column's top.
  expect((await standing(card, { atTheFullLetter: true })).overTheColumn, "pixels of the box over the column's top at the full letter").toBeGreaterThan(2);
  const ability = await standing(card);
  expect(ability.under).toEqual([]);
  expect(ability.onTheName).toEqual([]);
  expect(ability.outside).toEqual([]);
  expect(Number(ability.letter), "the letter the column took").toBeGreaterThan(0);
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  expectHealthyPage(page);
});
