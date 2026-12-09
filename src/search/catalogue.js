// What the site lists, in the language shown: the cards with the language's
// texts laid over the English ones by the card's id, and, for a language
// other than English, a text index and a name guesser made from those cards,
// so the search finds what is on screen. App hands this to handleSearch as
// its state.
import cards from "../assets/cards.json";
import { layOver, sortingLocale } from "../i18n/i18n.mjs";
import { withNote } from "../i18n/provenance.mjs";
import { nameSuggester } from "../suggest/suggest.mjs";
import { textSearch } from "./textSearch.mjs";

const byId = (list) => Object.fromEntries(list.map((card) => [card.id, card]));

const english = { allCards: byId(cards) };

// The texts of a card a language can replace. The latin name is the same in
// every language; `keywords` are the extra words the forage fish are found
// by (textSearch.mjs). Everything else stays as the English card has it.
const TEXTS = ["name", "ability", "description", "keywords"];

// What a card's note about its translation calls each of those texts
// (src/i18n/provenance.mjs), by the key a language's file has it under.
// The keywords are never shown, so the note never names them.
const NOTE_TEXTS = { name: "name", ability: "ability", description: "text" };

// A fish without a name in the language keeps its English name, and
// nothing says of the name that it is English: the name's element holds the
// fish's symbols too, which are named in the language shown. An ability or
// a description the language does not carry is another matter: the page
// draws it as the English page does and says that it is English
// (src/i18n/provenance.mjs).
const NAMES = ["name"];

// The card in a language, with what the language says of where its texts
// came from kept for the note, and which of them it left in English.
const withItsNote = (card, over) =>
  withNote(card, layOver(card, over, TEXTS), over, {
    kinds: NOTE_TEXTS,
    text: (entry, key) => entry[key],
    title: card.name,
    lay: (rest) => layOver(card, rest, TEXTS),
    names: NAMES,
  });

const made = new WeakMap();

/** The catalogue for a language's file; the English one when there is none. */
export function catalogueIn(file) {
  if (!file) return english;
  if (!made.has(file)) {
    const over = file.cards || {};
    const list = cards.map((card) => withItsNote(card, over[card.id]));
    made.set(file, {
      allCards: byId(list),
      searchText: textSearch(list),
      names: nameSuggester(list),
      locale: sortingLocale(file),
    });
  }
  return made.get(file);
}
