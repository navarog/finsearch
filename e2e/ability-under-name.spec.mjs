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
// And cards some of whose pictures come after everything else: a tag
// behind the name is no wider than nothing until its file has come.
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

// A hundredth of the card's width stays free between the column and the
// name, and between a name that gave way and what stands left of it. The
// look: with each nine tenths of that nearer to where it stood, column and
// name still do not meet.
const ALMOST_THE_AIR = 0.9;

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
    // A name that gave way does not end at the edge of what stands left of it, either.
    const atTheEdge = all.filter((one) => one.aside && one.leftOfTheName < ALMOST_THE_AIR).map((one) => [nameOf[one.latin], one.leftOfTheName]);
    expect(Object.fromEntries(atTheEdge), "names that gave way, by the hundredths of the card's width left free beside them").toEqual({});
    if (!lang) {
      const moved = all.filter((one) => one.lower || one.aside).map((one) => nameOf[one.latin]);
      expect(moved.sort(), "the English cards on which the column or the name moved").toEqual(MOVE_IN_ENGLISH);
    }
    expectHealthyPage(page);
  });
}

// ---- Made-up words

const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
/** The card `name` on the page. */
const cardNamed = (page, name) => page.locator(".cards-container .card").filter({ has: page.locator(".title", { hasText: exactly(name) }) });
/**
 * The card `name` in a language that says nothing but this: `ability` for
 * its ability (its English one where none is given) and `texts` for texts
 * of the interface, a heading say. With `without` (of holdBack below) the
 * page has everything but those pictures.
 */
const inMadeUpWords = async (page, name, { ability = entryNamed(name).ability, texts = {}, without = null } = {}) => {
  await speak(page, { file: { language: CODE, texts, cards: { [entryNamed(name).id]: { ability } } } });
  // With pictures held back, not until the page has loaded: that waits for them.
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(name)}`, without ? { waitUntil: "domcontentloaded" } : {});
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  const card = cardNamed(page, name);
  await expect(card).toBeVisible();
  await (without ? atRestWithout(page, without) : settled(page));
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

/** On how many lines the texts in `part` of the card's ability stand; with `atTheFullLetter`, as they would at the full letter. */
const linesIn = (card, part, { atTheFullLetter = false } = {}) =>
  card.locator(".ability-container").evaluate(
    (column, { part, atTheFullLetter }) => {
      const own = column.style.getPropertyValue("--ability-letter");
      if (atTheFullLetter) column.style.setProperty("--ability-letter", "1");
      const tops = new Set();
      const range = document.createRange();
      for (const piece of column.querySelectorAll(part)) {
        const texts = document.createTreeWalker(piece, NodeFilter.SHOW_TEXT);
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          range.selectNodeContents(text);
          for (const line of range.getClientRects()) if (line.width > 0) tops.add(Math.round(line.top));
        }
      }
      if (atTheFullLetter) own ? column.style.setProperty("--ability-letter", own) : column.style.removeProperty("--ability-letter");
      return tops.size;
    },
    { part, atTheFullLetter }
  );
/** On how many lines the heading of the card's ability stands. */
const headingLines = (card) => linesIn(card, ".ability-text.bold");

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
  expect(await linesIn(card, ".also-if", { atTheFullLetter: true }), "lines of the second box at the full letter").toBeGreaterThan(4);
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

/** The expansion's mark stands higher than the site draws it: where the last line of WITH_ROOM_UNDER comes down to. */
const withTheMarkHigher = (page) =>
  page.addInitScript(() => {
    const higher = new CSSStyleSheet();
    higher.replaceSync(".cards-container .card .expansion-logo { bottom: 5.4cqw; }");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, higher];
  });

test("a column that would come down onto a mark at the card's foot stays, and the name gives way", async ({ page }) => {
  // The card and the words of the test before, where the column comes down.
  // Here the expansion's mark stands higher than the site draws it: under
  // the column's last line where the column stood, and where that line
  // would come down to.
  await withTheMarkHigher(page);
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

// A name that fills its row, with as many tags as any card has, and a cost
// of three symbols left of it; the same two boxes as tall as the card.
const NO_ROOM_LEFT = ["Whitemargin Stargazer", { ability: "[FishEgg] also, if [PurpleCoral][PurpleCoral][PurpleCoral] lorem ipsum dolor: [DrawCard]" }];

test("a name that has no room to give way keeps its place, and the column's words take a smaller letter", async ({ page }) => {
  const [name, words] = NO_ROOM_LEFT;
  expect(tagsOf(entryNamed(name)), "tags behind the name").toBe(MOST_TAGS);
  const card = await inMadeUpWords(page, name, words);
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
  // Words that no letter holds on a line, seven of them: the smallest letter
  // and the broken words make a column that reaches up beside the tags.
  const word = "loremipsumdolorsitametconsecteturadipiscingelit";
  const card = await inMadeUpWords(page, "Stoplight Loosejaw", { ability: `[SchoolFeederMove] ${Array(7).fill(word).join(" ")}` });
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

// ---- Pictures that come late
//
// The column is fitted against the card as it is drawn at that moment. A
// picture whose file has not come is no wider than nothing: a tag behind the
// name is not in the heading's way yet, and a cost of three symbols is
// narrower than it will be. Whichever file comes last, the column and the
// name must end where they stand on a card whose pictures were all there.
// Here some pictures are held back until everything else has come.

/** Holds back the files of the site's pictures `names` until `come()`; `held` lists the requests for them. */
const holdBack = async (page, names) => {
  let come;
  const gate = new Promise((open) => (come = open));
  const held = [];
  await page.route(new RegExp(`/static/media/(${names.join("|")})\\.[0-9a-f]+\\.svg$`), async (route) => {
    held.push(route.request().url());
    await gate;
    await route.fallback();
  });
  return { names, held, come };
};

/** The page has everything but the pictures held back, and has drawn what it has. */
const atRestWithout = async (page, pictures) => {
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => pictures.held.length, { message: "requests for the pictures held back" }).toBeGreaterThanOrEqual(pictures.names.length);
  const others = () => [...page.ownInFlight].filter((request) => !pictures.held.includes(request.url())).length;
  await expect.poll(others, { message: "requests on their way besides the pictures held back" }).toBe(0);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};

/** How many pictures of `part` of the card have not come. */
const notCome = (card, part) => card.locator(`${part} img`).evaluateAll((pictures) => pictures.filter((picture) => !picture.complete).length);

// An English card that moves: two tags behind its name, the name gives way.
const TWO_TAGS = ["Prickly Anglerfish", ["Predator", "Bioluminescent"]];

for (const [which, late] of [
  ["the tags behind the name come", TWO_TAGS[1]],
  ["the second of two tags comes", TWO_TAGS[1].slice(1)],
]) {
  test(`${which} after everything else: the column is fitted against them, as on a card that had them`, async ({ page }) => {
    const [name, tags] = TWO_TAGS;
    expect(TAGS.filter((tag) => entryNamed(name)[tag]), "tags behind the name").toEqual(tags);
    const pictures = await holdBack(page, late);
    // Not until the page has loaded: that waits for the pictures.
    await page.goto(`./?find=${encodeURIComponent(name)}`, { waitUntil: "domcontentloaded" });
    const card = cardNamed(page, name);
    await expect(card).toBeVisible();
    await atRestWithout(page, pictures);
    // The test's own ground: the tags held back have not come, and the name has not gone as far as it will.
    expect(await notCome(card, ".name"), "tags that have not come").toBe(late.length);
    const without = parseFloat((await standing(card)).aside) || 0;
    pictures.come();
    await settled(page);
    const ability = await standing(card);
    expectClear(ability);
    expect(ability.letter, "the letter the column took").toBe("");
    expect(parseFloat(ability.aside) - without, "pixels the name went left once the tags had come").toBeGreaterThan(1);
    // And as on a page that is opened when the pictures are there.
    await page.reload();
    await expect(card).toBeVisible();
    await settled(page);
    const opened = await standing(card);
    expectClear(opened);
    expect(Math.abs(parseFloat(opened.aside) - parseFloat(ability.aside)), "pixels between the name's place after the tags came and on a page opened with them").toBeLessThan(0.05);
    expectHealthyPage(page);
  });
}

test("the cost's symbols come after everything else: a name that gave way into their room goes back", async ({ page }) => {
  // The card of the name that has no room to give way. Its cost has three
  // symbols; without their pictures the cost is narrower, and the name has room.
  const [name, words] = NO_ROOM_LEFT;
  const cost = ["cardCost", "eggCost"];
  expect(cost.map((field) => entryNamed(name)[field]), "symbols of the cost").toEqual([2, 1]);
  const pictures = await holdBack(page, ["DrawCard", "FishEgg"]);
  const card = await inMadeUpWords(page, name, { ...words, without: pictures });
  // The test's own ground: the cost's symbols have not come, and the name has given way.
  expect(await notCome(card, ".cost"), "symbols of the cost that have not come").toBe(3);
  expect((await standing(card)).aside, "how far the name went left without them").not.toBe("");
  pictures.come();
  await settled(page);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.aside, "how far the name went left").toBe("");
  expect(Number(ability.letter), "the letter the column took").toBeGreaterThan(0);
  expect(Number(ability.letter), "the letter the column took").toBeLessThan(1);
  expectHealthyPage(page);
});

test("the expansion's mark comes after everything else: a column that came down onto its place goes back", async ({ page }) => {
  // The card whose column would come down onto the mark. Without its picture the mark is no wider than nothing.
  await withTheMarkHigher(page);
  const pictures = await holdBack(page, ["SRLogo"]);
  const [name, words] = WITH_ROOM_UNDER;
  const card = await inMadeUpWords(page, name, { ...words, without: pictures });
  // The test's own ground: the mark has not come, and the column has come down.
  expect(await card.locator(".expansion-logo").evaluate((mark) => mark.complete), "the mark has come").toBe(false);
  expect((await standing(card)).lower, "how far the column came down without it").not.toBe("");
  pictures.come();
  await settled(page);
  const ability = await standing(card);
  expectClear(ability);
  expect(ability.letter, "the letter the column took").toBe("");
  expect(ability.lower, "how far the column came down").toBe("");
  expect(ability.aside, "how far the name went left").not.toBe("");
  expectHealthyPage(page);
});
