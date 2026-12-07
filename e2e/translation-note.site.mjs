// This site's part of e2e/translation-note.spec.mjs: the made-up language
// with what a language's file says of where its texts came from
// (src/i18n/provenance.mjs), and the cards the tests look at. Every other
// card has the made-up texts with nothing said of them, which is how a
// file gives the texts of a printed edition: such a card has no note.
import { readdirSync, readFileSync } from "node:fs";
import { languageFile, madeUp, madeUpCardText, rulingTexts } from "./made-up-language.mjs";

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const rulings = readJson("src/assets/rulings.json");

// Where the texts of a few cards came from, by the card's id.
const FROM = {
  1: { m: ["name", "ability"] },
  2: { m: ["description"] },
  3: { c: { name: "Wikidata" } },
  5: { c: { description: "Tuesday table" } },
  216: { m: ["name", "description"] },
};

const cardTexts = Object.fromEntries(
  cards.map((card) => [
    card.id,
    {
      name: madeUp(card.name),
      ...(card.ability && { ability: madeUpCardText(card.ability) }),
      ...(card.description && { description: madeUpCardText(card.description) }),
      ...(card.group === "forage" && { keywords: madeUp("forage fish forager ocean mat") }),
      ...FROM[card.id],
    },
  ])
);

const file = languageFile({
  symbols: readdirSync(new URL("../src/assets/icons", import.meta.url))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => name.replace(/\.svg$/, "")),
  cards: cardTexts,
});

const card = (id) => cards.find((entry) => entry.id === id);
const places = (page) => page.locator(".card-slot");
const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
// A card's place, by the name it is shown under.
const fish = (id) => (page) => places(page).filter({ has: page.locator(".title", { hasText: exactly(madeUp(card(id).name)) }) });
const NAME = ".title";
const ABILITY = ".ability-container";
const TEXT = ".description";
const withRulings = card(2);

export default {
  file,
  rulings: rulingTexts(),
  // The picture of a note: the first cards.
  shot: "",
  places,
  // The cards' own boxes, in the list's order.
  faces: (page) => page.locator(".card-slot > .card"),
  // What else hangs on a card's corner, for the test that no press area meets another.
  otherMarks: ".rulings-badge",
  // How many of the first cards of the list have a note: the fish 1, 2, 3 and 5.
  inTheList: { view: "", notes: 4, among: 5 },
  cards: [
    {
      name: "a fish whose name and ability a machine translated",
      view: "",
      place: fish(1),
      id: 1,
      title: "Abyssal Anglerfish",
      rows: [
        { key: "name", kind: "Name", from: "machine translation", at: NAME, current: madeUp(card(1).name) },
        { key: "ability", kind: "Ability", from: "machine translation", at: ABILITY, current: madeUpCardText(card(1).ability) },
      ],
      printed: [TEXT],
    },
    {
      name: "a fish whose name is from Wikidata and whose other texts are printed",
      view: "",
      place: fish(3),
      id: 3,
      title: "Abyssal Spiderfish",
      rows: [{ key: "name", kind: "Name", from: "the species' usual name in this language, from Wikidata", at: NAME, current: madeUp(card(3).name) }],
      printed: [ABILITY, TEXT],
    },
    {
      name: "a fish whose description players put into words",
      view: "",
      place: fish(5),
      id: 5,
      title: "Angler",
      rows: [
        {
          key: "description",
          kind: "Card text",
          from: "translated by players ({name})",
          values: { name: "Tuesday table" },
          at: TEXT,
          current: madeUpCardText(card(5).description),
        },
      ],
      printed: [NAME, ABILITY],
    },
    {
      name: "a fish with rulings, whose description a machine translated",
      view: "",
      place: fish(2),
      id: 2,
      title: "Abyssal Halosaur",
      rows: [{ key: "description", kind: "Card text", from: "machine translation", at: TEXT, current: madeUpCardText(card(2).description) }],
      printed: [NAME, ABILITY],
    },
    {
      name: "a fish of the ocean mat, which has no ability",
      view: "deck=forage",
      place: fish(216),
      id: 216,
      title: "Catalina Goby",
      rows: [
        { key: "name", kind: "Name", from: "machine translation", at: NAME, current: madeUp(card(216).name) },
        { key: "description", kind: "Card text", from: "machine translation", at: TEXT, current: madeUpCardText(card(216).description) },
      ],
      printed: [],
    },
  ],
  // A card that is printed throughout: no note.
  printed: { view: "", place: fish(4) },
  // A card with more than one ruling, and how its rulings are opened.
  ruling: {
    view: "",
    open: async (page) => {
      await fish(withRulings.id)(page).locator(".rulings-badge").click();
      await page.getByRole("dialog").waitFor();
    },
    first: rulings[withRulings.id][0],
    count: rulings[withRulings.id].length,
  },
};
