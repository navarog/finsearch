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
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { CODE, speak } from "./made-up-language.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
// The symbol as an ability's text names it, which is also how the search
// field names it: the text finds the cards that have it, in any language.
const SYMBOL = "[AllPlayers]";
const WITH_THE_SYMBOL = cards.filter((card) => card.ability?.includes(SYMBOL));
// A card on the page is told by its latin name, which no language changes.
const nameOf = Object.fromEntries(cards.map((card) => [card.latin, card.name]));
const entryNamed = (name) => cards.find((card) => card.name === name);

// The fonts have come and the page has drawn what it shows.
const settled = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
};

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

/**
 * How the ability of a card stands to its players symbol and to the card's
 * name, by the layout. A line is as high as the text's line height (the box
 * the browser gives a line of letters is a little higher than that), a
 * symbol is its picture's box.
 *
 * - `under`: every line of its texts and every other symbol that reaches
 *   under the players symbol, with how far in pixels.
 * - `onTheName`: every line and symbol of it that lies on a line of the
 *   card's name or latin name, or on a tag behind the name. With
 *   `atTheFullLetter` the column's words are given the full letter for the
 *   look, and their own again after it.
 * - `outside`: every line that is not inside its box (the `.ability` around
 *   it) or not inside the card, and every symbol that is not inside the
 *   card. The card is what it shows: it cuts at the inner edge of its border.
 * - `letter`: the smaller letter the column took, "" for the full one.
 * - `inTheMiddle`: how far the box's last line would reach under the
 *   symbol's top if the box stood in the column's middle, in pixels.
 * - `overTheColumn`: how far the box reaches out at the column's top, in
 *   pixels; negative is the room it leaves there.
 */
const standing = (card, { atTheFullLetter = false } = {}) =>
  card.evaluate((card, atTheFullLetter) => {
    const column = card.querySelector(".ability-container");
    const players = column.querySelector("img.AllPlayers");
    const symbol = players.getBoundingClientRect();
    const tenth = (px) => Math.round(px * 10) / 10;
    const into = (piece, other) => {
      const across = Math.min(piece.right, other.right) - Math.max(piece.left, other.left);
      const down = Math.min(piece.bottom, other.bottom) - Math.max(piece.top, other.top);
      return across > 0.5 && down > 0.5 ? tenth(Math.min(across, down)) : 0;
    };
    const inside = (piece, box) =>
      piece.left >= box.left - 0.5 && piece.right <= box.right + 0.5 && piece.top >= box.top - 0.5 && piece.bottom <= box.bottom + 0.5;
    const frame = card.getBoundingClientRect();
    const whole = { left: frame.left + card.clientLeft, top: frame.top + card.clientTop };
    whole.right = whole.left + card.clientWidth;
    whole.bottom = whole.top + card.clientHeight;
    const letter = column.style.getPropertyValue("--ability-letter");
    if (atTheFullLetter) column.style.setProperty("--ability-letter", 1);
    // The lines of the texts in a part of the card, and its pictures.
    const linesOf = (part) => {
      const lines = [];
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.nodeValue.trim();
        if (!text) continue;
        const lineHeight = parseFloat(getComputedStyle(node.parentElement).lineHeight);
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          const higher = Math.max(0, rect.height - lineHeight) / 2;
          lines.push({ what: `"${text}"`, box: node.parentElement.closest(".ability")?.getBoundingClientRect(), left: rect.left, right: rect.right, top: rect.top + higher, bottom: rect.bottom - higher });
        }
      }
      return lines;
    };
    const picturesOf = (part) =>
      [...part.querySelectorAll("img")].filter((picture) => picture !== players).map((picture) => {
        const box = picture.getBoundingClientRect();
        return { what: picture.alt, left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      });
    const name = card.querySelector(".name");
    const named = [...linesOf(name), ...picturesOf(name).map((tag) => ({ ...tag, what: `the tag ${tag.what}` }))];
    const found = { latin: card.querySelector(".latin").textContent.trim(), under: [], onTheName: [], outside: [], letter };
    const lines = linesOf(column);
    const pictures = picturesOf(column);
    for (const piece of [...lines, ...pictures]) {
      if (into(piece, symbol)) found.under.push(`${piece.what} by ${into(piece, symbol)} px`);
      for (const other of named) if (into(piece, other)) found.onTheName.push(`${piece.what} on ${other.what} by ${into(piece, other)} px`);
      if (!inside(piece, whole)) found.outside.push(`${piece.what} outside the card`);
    }
    for (const line of lines) if (!inside(line, line.box)) found.outside.push(`${line.what} outside its box`);
    // The box in the middle of the column's own room, as it stood before.
    const box = players.closest(".ability");
    const style = getComputedStyle(column);
    const room = column.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const top = column.getBoundingClientRect().top + column.clientTop + parseFloat(style.paddingTop);
    const lastLine = top + (room + box.getBoundingClientRect().height) / 2 - parseFloat(getComputedStyle(box).paddingBottom);
    found.inTheMiddle = tenth(lastLine - symbol.top);
    found.overTheColumn = tenth(column.getBoundingClientRect().top - box.getBoundingClientRect().top);
    if (atTheFullLetter) letter ? column.style.setProperty("--ability-letter", letter) : column.style.removeProperty("--ability-letter");
    return found;
  }, atTheFullLetter);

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
