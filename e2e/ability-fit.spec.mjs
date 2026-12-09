// A card's ability in a language whose words are longer than the English
// ones (fitAbility in src/card/Card.jsx). The column of the ability is as
// wide as it is in English, and the card cuts off what reaches outside it:
// a long word ran out at the card's right edge, and a text that made the
// column taller than the card lost its last symbol at the card's foot. The
// column's words now take a smaller letter until everything is inside, and
// are measured again when the card's width changes or a font has come.
//
// The texts here are made up and live in this file: none of them is a line
// of a translation the site ships, so the test holds whatever the languages
// say. They are a language (e2e/made-up-language.mjs answers for its file)
// that says nothing but the abilities of six cards, in placeholder words.
// Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import { CODE, speak } from "./made-up-language.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
const idOf = (name) => cards.find((card) => card.name === name).id;

// One word that is wider than its place in either kind of box at the full
// letter and fits at a smaller one, and one that no letter holds.
const LONG = "loremipsumdolorsit";
const LONGER = "loremipsumdolorsitametconsecteturadipiscingelit";
// One that is only a little wider than its place: how much smaller a letter
// it needs changes with the card's width.
const NEARLY = "loremipsumdolor";

const ABILITIES = {
  // Two boxes: the second one starts at "also, if".
  "Armored Searobin": `[Discard] also, if ${LONG} [BlueCoral][BlueCoral][BlueCoral]: [DrawCard]`,
  // One box.
  "Variegated Lizardfish": `3 [Wave] if [AnyCoral][AnyCoral][AnyCoral][AnyCoral][AnyCoral] (${LONG} 5)`,
  // Two boxes, and a word that is wider than its place at the smallest letter too.
  Owlfish: `[Discard] also, if ${LONGER} [BlueCoral][BlueCoral][BlueCoral]: [FishEgg]`,
  // Two boxes whose words take more lines than the English ones. In English
  // this card's column is exactly as tall as the card.
  "Bluering Angelfish":
    "[FishEgg] also, if lorem ipsum dolor sit [PurpleCoral][PurpleCoral][PurpleCoral] amet lorem ipsum dolor sit amet: [ConsumeFish1]",
  // Two boxes, and a word that takes another letter in a window of another width.
  Daggertooth: `[Discard] also, if ${NEARLY} [GreenCoral][GreenCoral][GreenCoral]: [DrawCard]`,
  // Two boxes, and the first so tall that the two are taller than the column;
  // the second holds little, so everything in it stays inside it.
  "Atlantic Thornyhead":
    "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore [ConsumeFish1] also, if [FishEgg]",
};

const file = {
  language: CODE,
  cards: Object.fromEntries(Object.entries(ABILITIES).map(([name, ability]) => [idOf(name), { ability }])),
};

const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
const cardNamed = (page, name) =>
  page.locator(".cards-container .card").filter({ has: page.locator(".title", { hasText: exactly(name) }) });

// The fonts have come and the page has drawn what it shows.
const settled = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
};

const inTheLanguage = async (page, name) => {
  await speak(page, { file });
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(name)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await expect(cardNamed(page, name)).toBeVisible();
  await settled(page);
  return cardNamed(page, name);
};

/**
 * Where the ability of a card stands: every line of its texts that is not
 * inside its box (the `.ability` around it) or not inside the card, and
 * every symbol that is not inside the card. The card is what it shows: it
 * cuts at the inner edge of its border. A line is as high as the text's
 * line height: the box the browser gives a line of letters is a little
 * higher than that. With `word`: on how many lines that word stands, how
 * wide it is at the full letter and how wide its place is.
 */
const abilityOf = (card, word = null) =>
  card.evaluate((card, word) => {
    const column = card.querySelector(".ability-container");
    const inside = (piece, box) =>
      piece.left >= box.left - 0.5 && piece.right <= box.right + 0.5 && piece.top >= box.top - 0.5 && piece.bottom <= box.bottom + 0.5;
    const frame = card.getBoundingClientRect();
    const whole = { left: frame.left + card.clientLeft, top: frame.top + card.clientTop };
    whole.right = whole.left + card.clientWidth;
    whole.bottom = whole.top + card.clientHeight;
    const found = { linesOutsideTheirBox: [], linesOutsideTheCard: [], symbolsOutsideTheCard: [], letter: column.style.getPropertyValue("--ability-letter") };
    const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue.trim()) continue;
      const box = node.parentElement.closest(".ability").getBoundingClientRect();
      const lineHeight = parseFloat(getComputedStyle(node.parentElement).lineHeight);
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const higher = Math.max(0, rect.height - lineHeight) / 2;
        const line = { left: rect.left, right: rect.right, top: rect.top + higher, bottom: rect.bottom - higher };
        if (!inside(line, box)) found.linesOutsideTheirBox.push(node.nodeValue.trim());
        if (!inside(line, whole)) found.linesOutsideTheCard.push(node.nodeValue.trim());
      }
      const at = word ? node.nodeValue.indexOf(word) : -1;
      if (at < 0) continue;
      range.setStart(node, at);
      range.setEnd(node, at + word.length);
      found.wordOnLines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      // The word by itself at the full letter, and the room a line has in this text's place.
      const text = node.parentElement;
      const alone = document.createElement("span");
      alone.textContent = word;
      alone.style.cssText = `position: absolute; visibility: hidden; white-space: nowrap; font-size: ${getComputedStyle(text.parentElement).fontSize}`;
      text.append(alone);
      found.wordAtTheFullLetter = alone.getBoundingClientRect().width;
      alone.remove();
      const around = text.closest(".ability");
      const padding = (element, side) => parseFloat(getComputedStyle(element)[`padding${side}`]);
      found.placeOfALine = around.clientWidth - padding(around, "Left") - padding(around, "Right") - padding(text, "Left") - padding(text, "Right");
    }
    for (const symbol of column.querySelectorAll("img")) if (!inside(symbol.getBoundingClientRect(), whole)) found.symbolsOutsideTheCard.push(symbol.alt);
    return found;
  }, word);

const NOTHING_OUTSIDE = { linesOutsideTheirBox: [], linesOutsideTheCard: [], symbolsOutsideTheCard: [] };
const outside = ({ linesOutsideTheirBox, linesOutsideTheCard, symbolsOutsideTheCard }) => ({ linesOutsideTheirBox, linesOutsideTheCard, symbolsOutsideTheCard });

for (const [kind, name] of [
  ["the second box of an ability with two boxes", "Armored Searobin"],
  ["an ability with one box", "Variegated Lizardfish"],
]) {
  test(`a word wider than its place in ${kind} stays whole, inside its box and inside the card`, async ({ page }) => {
    const card = await inTheLanguage(page, name);
    await expect(card.locator(".ability-container")).toContainText(LONG);
    const ability = await abilityOf(card, LONG);
    // The test's own ground: at the full letter the word is wider than a line of its place.
    expect(ability.wordAtTheFullLetter, "the word at the full letter, against the room of a line").toBeGreaterThan(ability.placeOfALine + 2);
    expect(outside(ability)).toEqual(NOTHING_OUTSIDE);
    expect(ability.wordOnLines, "the lines the word stands on").toBe(1);
    expectHealthyPage(page);
  });
}

test("a word that the smallest letter does not hold either is broken, and stays inside its box and the card", async ({ page }) => {
  const card = await inTheLanguage(page, "Owlfish");
  await expect(card.locator(".ability-container")).toContainText(LONGER);
  const ability = await abilityOf(card, LONGER);
  // At six tenths of the full letter, the smallest, the word is still wider than a line.
  expect(ability.wordAtTheFullLetter * 0.6, "the word at the smallest letter, against the room of a line").toBeGreaterThan(ability.placeOfALine + 2);
  expect(outside(ability)).toEqual(NOTHING_OUTSIDE);
  expect(ability.wordOnLines, "the lines the word stands on").toBeGreaterThan(1);
  expectHealthyPage(page);
});

test("an ability whose words take more lines than the English ones keeps every word and symbol inside the card", async ({ page }) => {
  const card = await inTheLanguage(page, "Bluering Angelfish");
  const ability = await abilityOf(card);
  expect(outside(ability)).toEqual(NOTHING_OUTSIDE);
  // The symbol after the colon is the last thing in the column: the one the card used to cut off.
  await expect(card.locator(".ability.also-if img").last()).toHaveAttribute("alt", "ConsumeFish1");
  expectHealthyPage(page);
});

test("two boxes that are taller than the column together keep every word and symbol inside the card", async ({ page }) => {
  const card = await inTheLanguage(page, "Atlantic Thornyhead");
  const ability = await abilityOf(card);
  expect(outside(ability)).toEqual(NOTHING_OUTSIDE);
  // The test's own ground: at the full letter the two boxes are taller than the column.
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  await expect(card.locator(".ability.also-if img").last()).toHaveAttribute("alt", "FishEgg");
  expectHealthyPage(page);
});

test("the ability is fitted again when the window's width changes", async ({ page }) => {
  // The letter a text takes depends on the card's width. The other width is
  // one where this word needs another letter than at the first, and one that
  // the browser does not answer by saying that its fonts have come: it does
  // at some changes of width, and that alone fits the cards again.
  const own = page.viewportSize();
  const other = { width: own.width > 1000 ? 1366 : 480, height: own.height };
  const name = "Daggertooth";
  const fitted = async (letter) => {
    await expect.poll(async () => (await abilityOf(cardNamed(page, name), NEARLY)).letter, { message: "the letter after the change of width" }).toBe(letter);
    await settled(page);
    return abilityOf(cardNamed(page, name), NEARLY);
  };
  // What a page loaded at each of the two widths takes.
  const atOwn = await abilityOf(await inTheLanguage(page, name), NEARLY);
  expect(atOwn.wordAtTheFullLetter, "the word at the full letter, against the room of a line").toBeGreaterThan(atOwn.placeOfALine);
  await page.setViewportSize(other);
  await page.reload();
  await expect(cardNamed(page, name)).toBeVisible();
  await settled(page);
  const atOther = await abilityOf(cardNamed(page, name), NEARLY);
  // The test's own ground: the two widths take different letters.
  expect(atOther.letter, "the letter at the other width, against the one at the first").not.toBe(atOwn.letter);
  expect(outside(atOther)).toEqual(NOTHING_OUTSIDE);
  // The same page, taken to the first width and back with no reload.
  await page.evaluate(() => {
    window.fontsCame = 0;
    document.fonts.addEventListener("loadingdone", () => (window.fontsCame += 1));
  });
  await page.setViewportSize(own);
  expect(outside(await fitted(atOwn.letter))).toEqual(NOTHING_OUTSIDE);
  await page.setViewportSize(other);
  expect(outside(await fitted(atOther.letter))).toEqual(NOTHING_OUTSIDE);
  // The test's own ground: it was the width that fitted the card again.
  expect(await page.evaluate(() => window.fontsCame), "times the browser said its fonts had come").toBe(0);
  expectHealthyPage(page);
});

test("in English every ability keeps its full letter and stands inside its box and the card", async ({ page }) => {
  await page.goto("./");
  const shown = page.locator(".cards-container .card");
  await expect(shown.first()).toBeVisible();
  // The list shows thirty entries more each time its end is reached.
  const toTheEnd = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return shown.count();
  };
  await expect.poll(toTheEnd, { intervals: [100], message: "the entries on the page" }).toBe(cards.length);
  await settled(page);
  const abilities = await Promise.all((await shown.all()).map((card) => abilityOf(card)));
  expect(abilities.filter((ability) => ability.letter).length, "abilities with a smaller letter").toBe(0);
  expect(abilities.map(outside).filter((ability) => JSON.stringify(ability) !== JSON.stringify(NOTHING_OUTSIDE))).toEqual([]);
  expectHealthyPage(page);
});

test("a font that comes late leaves an English ability its full letter, as soon as it has come", async ({ page }) => {
  // Until the card's font has come the browser lays the words out in another
  // one, which is wider: the column is too tall then and takes a smaller
  // letter. When the ability's own font has come the words are measured
  // again, also while the card's other fonts are still on their way.
  const gate = () => {
    let open;
    const opened = new Promise((resolve) => (open = resolve));
    return { open, opened, held: 0 };
  };
  const own = gate();
  const others = gate();
  await page.route("**/*.woff2", async (route) => {
    const font = /BarlowCondensed/.test(route.request().url()) ? own : others;
    font.held += 1;
    await font.opened;
    await route.continue();
  });
  const name = "Bluering Angelfish";
  // Not until the page has loaded: that waits for the fonts.
  await page.goto(`./?find=${encodeURIComponent(name)}`, { waitUntil: "domcontentloaded" });
  const column = cardNamed(page, name).locator(".ability-container");
  await expect(column).toBeVisible();
  const letter = () => column.evaluate((column) => column.style.getPropertyValue("--ability-letter"));
  // The control: in the other font this column does not fit.
  await expect.poll(letter, { message: "the letter while the fonts are held back" }).not.toBe("");
  expect(own.held, "requests for the ability's font, held back").toBeGreaterThan(0);
  expect(others.held, "requests for the card's other fonts, held back").toBeGreaterThan(0);
  own.open();
  await expect.poll(letter, { message: "the letter once the ability's font has come" }).toBe("");
  // The control: the other fonts have not come yet.
  expect(await page.evaluate(() => document.fonts.status), "the page's fonts").toBe("loading");
  others.open();
  await settled(page);
  expect(await letter()).toBe("");
  expect(outside(await abilityOf(cardNamed(page, name)))).toEqual(NOTHING_OUTSIDE);
  expectHealthyPage(page);
});

test("a font the page gets after its cards are drawn moves the words too, and they are fitted again", async ({ page }) => {
  // The page's own fonts each say when they have come. A font that is given
  // to the page later does not, and the browser says for it that no font is
  // on its way any more. Here the ability's font comes once more, half as
  // wide again: at the full letter the column no longer fits.
  const files = [];
  page.on("request", (request) => {
    if (/\.woff2$/.test(request.url())) files.push(request.url());
  });
  const name = "Bluering Angelfish";
  await page.goto(`./?find=${encodeURIComponent(name)}`);
  const column = cardNamed(page, name).locator(".ability-container");
  await expect(column).toBeVisible();
  await settled(page);
  const letter = () => column.evaluate((column) => column.style.getPropertyValue("--ability-letter"));
  expect(await letter(), "the letter in the page's own font").toBe("");
  const file = files.find((address) => /BarlowCondensed/.test(address));
  expect(file, "the file of the ability's font").toBeTruthy();
  await page.evaluate(async (file) => {
    const wider = new FontFace("Barlow Condensed", `url(${file})`, { sizeAdjust: "150%" });
    document.fonts.add(wider);
    await wider.load();
  }, file);
  await expect.poll(letter, { message: "the letter once the wider font has come" }).not.toBe("");
  await settled(page);
  expect(outside(await abilityOf(cardNamed(page, name)))).toEqual(NOTHING_OUTSIDE);
  expectHealthyPage(page);
});
