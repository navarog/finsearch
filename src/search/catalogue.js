// What the site lists, in the language shown: the cards with the language's
// texts laid over the English ones by the card's id, and, for a language
// other than English, a text index and a name guesser made from those cards,
// so the search finds what is on screen. App hands this to handleSearch as
// its state.
import cards from "../assets/cards.json";
import { layOver, sortingLocale } from "../i18n/i18n.mjs";
import { nameSuggester } from "../suggest/suggest.mjs";
import { textSearch } from "./textSearch.mjs";

const byId = (list) => Object.fromEntries(list.map((card) => [card.id, card]));

const english = { allCards: byId(cards) };

// The texts of a card a language can replace. The latin name is the same in
// every language; `keywords` are the extra words the forage fish are found
// by (textSearch.mjs). Everything else stays as the English card has it.
const TEXTS = ["name", "ability", "description", "keywords"];

const made = new WeakMap();

/** The catalogue for a language's file; the English one when there is none. */
export function catalogueIn(file) {
  if (!file) return english;
  if (!made.has(file)) {
    const over = file.cards || {};
    const list = cards.map((card) => layOver(card, over[card.id], TEXTS));
    made.set(file, {
      allCards: byId(list),
      searchText: textSearch(list),
      names: nameSuggester(list),
      locale: sortingLocale(file),
    });
  }
  return made.get(file);
}
