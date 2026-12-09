// The site in another language (src/i18n, README "Languages"). The language
// here is made up and lives in the tests, whatever languages the site ships
// (e2e/languages.spec.mjs tries those): e2e/made-up-language.mjs builds it
// from the site's own texts and cards and answers the browser's requests
// for its files. What is tested is the plumbing: every text of the
// interface goes through the lookup, the cards' texts are laid over the
// English ones, `lang` in the address follows the rules, Google's tag
// learns nothing of the language, and a visit in English asks for no
// language's file. Runs at 1280x800 and 390x844; the count chips are tried
// at 1000x800 as well.
import { readdirSync, readFileSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import { CODE, languageFile, languageTests, madeUp, madeUpCardText, rulingTexts, speak } from "./made-up-language.mjs";

const { test, expect, openFilters, pageAtRest } = fixtures;

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const rulings = readJson("src/assets/rulings.json");

// The language's texts for every card, by its id: name, ability and
// description, and for the fish of the ocean mat the extra words they are
// found by (src/search/catalogue.js). The latin name is not a text of it.
const cardTexts = Object.fromEntries(
  cards.map((card) => [
    card.id,
    {
      name: madeUp(card.name),
      ...(card.ability && { ability: madeUpCardText(card.ability) }),
      ...(card.description && { description: madeUpCardText(card.description) }),
      ...(card.group === "forage" && { keywords: madeUp("forage fish forager ocean mat") }),
    },
  ])
);

const file = languageFile({
  // A symbol is named by its file in src/assets/icons.
  symbols: readdirSync(new URL("../src/assets/icons", import.meta.url))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => name.replace(/\.svg$/, "")),
  cards: cardTexts,
});

const shown = (page) => page.locator(".cards-container .card");
const searchBox = (page) => page.getByRole("textbox");
const inTheLanguage = async (page, address) => {
  await speak(page, { file, rulings: rulingTexts() });
  await page.goto(`./?lang=${CODE}&${address}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await expect(shown(page).first()).toBeVisible();
};
const find = (text) => `find=${encodeURIComponent(text)}`;
const withRulings = cards.find((card) => rulings[card.id]);

languageTests(fixtures, {
  file,
  rulings: rulingTexts(),
  ready: (page) => shown(page).first(),
  searchBox,
  word: "shark",
  short: "deck=starter",
  views: [
    { name: "the first cards, with the panel open and the question shown", address: "", open: openFilters },
    {
      name: "the starter cards and the fish of the ocean mat, down to the footer",
      address: "deck=starter,forage",
      open: (page) => expect(page.getByRole("contentinfo")).toBeVisible(),
    },
    {
      name: "the closest names for a misspelt one",
      address: find(madeUp("anglerfsh")),
      open: (page) => expect(page.locator(".suggestion-note")).toContainText(madeUp("Nothing matches")),
    },
    {
      name: "a search for an icon",
      address: find("[FishEgg]"),
      open: (page) => expect(page.locator(".emoji-marker img")).toHaveAttribute("alt", madeUp("FishEgg")),
    },
    {
      name: "the rulings of a card",
      address: find(madeUp(withRulings.name)),
      open: async (page) => {
        await page.locator(".rulings-badge").first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
      },
    },
  ],
  // What stays English, by name: the latin names; who gave a ruling; and the
  // name of an icon in the search text, which is hidden under its picture.
  allow: {
    selectors: [".latin", ".emoji-marker span"],
    texts: [...new Set(Object.values(rulings).flat().flatMap((ruling) => ruling.sources.map((source) => source.author)))],
  },
});

// The places that used to read English as a pattern.

// How each card on screen draws its ability: the boxes, and in each the
// kinds of its pieces in order.
const abilityShapes = (page) =>
  shown(page).evaluateAll((list) =>
    list.map((card) =>
      [...card.querySelectorAll(".ability-container .ability")].map((box) =>
        [...box.children].map((piece) => `${piece.tagName.toLowerCase()}.${piece.className}`)
      )
    )
  );

test("an ability in the language's letters is cut into the same pieces as the English one", async ({ page }) => {
  await page.goto("./");
  await expect(shown(page).first()).toBeVisible();
  const english = await abilityShapes(page);
  expect(english.flat(2).some((piece) => piece.startsWith("div.ability-text"))).toBe(true);
  await pageAtRest(page);

  await inTheLanguage(page, "");
  expect(await abilityShapes(page)).toEqual(english);
  // And what the pieces say is the card's text in the language.
  const first = cards.find((card) => card.ability && /[a-z]{3}/.test(card.ability.replace(/\[[^\]]*\]/g, "")));
  const words = first.ability.replace(/\[[^\]]*\]/g, " ").replace(/\d+\s*$/, "").trim().split(/\s{2,}/)[0];
  await searchBox(page).fill(madeUp(first.name));
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page).locator(".ability-container")).toContainText(madeUp(words));
});

test("the second box of an ability starts at the language's own words for \"also, if\"", async ({ page }) => {
  const card = cards.find((entry) => entry.abilityType === "IfActivated" && entry.ability?.includes("also, if"));
  await page.goto(`./?${find(card.name)}`);
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page).locator(".ability.also-if")).toContainText("also, if");
  await pageAtRest(page);

  await inTheLanguage(page, find(madeUp(card.name)));
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page).locator(".ability.also-if")).toContainText(madeUp("also, if"));
  await expect(shown(page).locator(".ability")).toHaveCount(2);
});

// A text the language's file does not carry is the English one, and the
// page draws it as the English page does: under the English heading, cut at
// the English words, with its symbols named in English, and its element
// says that it is English (src/i18n/provenance.mjs). A real file leaves
// abilities out; the made-up one here leaves out one of each kind.
const twoBoxes = cards.filter((entry) => entry.abilityType === "IfActivated" && entry.ability?.includes("also, if"));
const symbolsOnly = cards.find((entry) => entry.ability && !/\p{L}/u.test(entry.ability.replace(/\[[^\]]*\]/g, "")));
// The made-up language without the ability of `lacking`, a fish with two
// boxes, without any part for `absent`, another such fish, and without the
// ability of a fish whose ability is symbols only.
const [lacking, carried, absent] = twoBoxes;
const leaving = {
  ...file,
  cards: Object.fromEntries(
    Object.entries(cardTexts)
      .filter(([id]) => Number(id) !== absent.id)
      .map(([id, { ability, ...rest }]) => [id, [lacking.id, symbolsOnly.id].includes(Number(id)) ? rest : { ...rest, ...(ability && { ability }) }])
  ),
};
// How the one card on screen draws its ability, and what its texts' elements say of their language.
const drawn = (page) =>
  shown(page).evaluate((card) => {
    const says = (selector) => {
      const element = card.querySelector(selector);
      return { lang: element.getAttribute("lang"), dir: element.getAttribute("dir"), noted: element.hasAttribute("data-translation") };
    };
    const ability = card.querySelector(".ability-container");
    return {
      ability: says(".ability-container"),
      name: says(".title"),
      description: says(".description"),
      heading: ability.querySelector(".ability-text.bold").textContent,
      boxes: ability.querySelectorAll(".ability").length,
      symbols: [...ability.querySelectorAll("img")].map((symbol) => symbol.alt),
      html: ability.innerHTML,
    };
  });
const NOTHING_SAID = { lang: null, dir: null, noted: false };
const ENGLISH_TEXT = { lang: "en", dir: "ltr", noted: false };

test("an ability the language does not carry is drawn as the English page draws it and says that it is English, and one it carries is not", async ({ page }) => {
  // The English page: the heading, the two boxes, and no word about a language on any element.
  const english = {};
  for (const card of [lacking, absent, symbolsOnly]) {
    await page.goto(`./?${find(card.name)}`);
    await expect(shown(page)).toHaveCount(1);
    english[card.id] = await drawn(page);
    expect([english[card.id].ability, english[card.id].name, english[card.id].description]).toEqual([NOTHING_SAID, NOTHING_SAID, NOTHING_SAID]);
  }
  expect([english[lacking.id].heading, english[lacking.id].boxes]).toEqual(["IF ACTIVATED:", 2]);
  await pageAtRest(page);

  await speak(page, { file: leaving, rulings: rulingTexts() });
  const inTheLanguageOf = async (address) => {
    await page.goto(`./?lang=${CODE}&${address}`);
    await expect(page.locator("html")).toHaveAttribute("lang", CODE);
    await expect(shown(page)).toHaveCount(1);
    return drawn(page);
  };

  // The ability the file leaves out: English, drawn to the letter as on the English page.
  const left = await inTheLanguageOf(find(madeUp(lacking.name)));
  expect(left.ability).toEqual(ENGLISH_TEXT);
  expect([left.heading, left.boxes]).toEqual(["IF ACTIVATED:", 2]);
  await expect(shown(page).locator(".ability.also-if")).toContainText("also, if");
  expect(left.symbols).toEqual(english[lacking.id].symbols);
  expect(left.html).toBe(english[lacking.id].html);
  // The texts the file has for that fish are the language's, as they were.
  expect([left.name, left.description]).toEqual([NOTHING_SAID, NOTHING_SAID]);
  await expect(shown(page).locator(".title")).toContainText(madeUp(lacking.name));

  // The same kind of ability, carried: under the language's heading, cut at the language's words.
  const whole = await inTheLanguageOf(find(madeUp(carried.name)));
  expect(whole.ability).toEqual(NOTHING_SAID);
  expect([whole.heading, whole.boxes]).toEqual([madeUp("IF ACTIVATED:"), 2]);
  await expect(shown(page).locator(".ability.also-if")).toContainText(madeUp("also, if"));
  expect(whole.symbols.every((name) => !/[A-Za-z]/.test(name))).toBe(true);

  // A fish the file has no part for: its ability and its description are English; its name
  // stays English and nothing is said of it (the name's element holds the fish's symbols too).
  const none = await inTheLanguageOf(find(absent.name));
  expect([none.ability, none.description, none.name]).toEqual([ENGLISH_TEXT, ENGLISH_TEXT, NOTHING_SAID]);
  expect(none.html).toBe(english[absent.id].html);

  // Symbols have no word: such an ability is no language's, and stands under the language's heading.
  const symbols = await inTheLanguageOf(find(madeUp(symbolsOnly.name)));
  expect(symbols.ability).toEqual(NOTHING_SAID);
  expect(symbols.heading).toBe(madeUp(english[symbolsOnly.id].heading));
  expect(symbols.symbols.every((name) => !/[A-Za-z]/.test(name))).toBe(true);

  // None of the four has a note: the file says of no text that it is not the printed edition's.
  await expect(page.locator("[data-translation]")).toHaveCount(0);
});

test("the search looks in the language's texts, and finds as many as the English one", async ({ page }) => {
  const counters = () => page.locator(".search-count").allInnerTexts();
  await page.goto(`./?${find("shark")}`);
  await expect(shown(page).first()).toBeVisible();
  const english = await counters();
  await pageAtRest(page);

  await inTheLanguage(page, find(madeUp("shark")));
  expect((await counters()).map(madeUp)).toEqual(english.map(madeUp));
  // The fish of the ocean mat are found by the language's own extra words.
  await searchBox(page).fill(madeUp("forager"));
  await expect(shown(page)).toHaveCount(cards.filter((card) => card.group === "forage").length);
  // The English words find nothing in it.
  await searchBox(page).fill("forager");
  await expect(shown(page)).toHaveCount(0);
});

test("a ruling the language has no text for is shown in English", async ({ page }) => {
  const [first, ...rest] = Object.entries(rulingTexts());
  await speak(page, { file, rulings: Object.fromEntries(rest) });
  const cardId = Object.keys(rulings).find((id) => rulings[id].some((ruling) => ruling.id === first[0]));
  const card = cards.find((entry) => String(entry.id) === cardId);
  const english = rulings[cardId].find((ruling) => ruling.id === first[0]).text;
  await page.goto(`./?lang=${CODE}&${find(madeUp(card.name))}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await page.locator(".rulings-badge").first().click();
  const texts = page.getByRole("dialog").locator(".rulings-list li > p:first-child");
  await expect(texts.filter({ hasText: english })).toHaveCount(1);
  expect(rulings[cardId].length - 1).toBe(await texts.filter({ hasText: /[Ａ-ｚ]/ }).count());
});
