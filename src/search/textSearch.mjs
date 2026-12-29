// The text search: a FlexSearch index over the name, latin name and ability
// text of every card. Kept out of Search.jsx so that `npm run test:data` can run
// the very same search in Node (test/typo-search.test.mjs).
import FlexSearch from "flexsearch";

// Extra search words for entries that are not cards, so that "forage" or
// "mat" finds the fish printed on the ocean mat. A language gives its own
// with the entry's texts, as `keywords` (catalogue.js).
const searchKeywords = (card) =>
  card.keywords ?? (card.group === "forage" ? "forage fish forager ocean mat" : "");

// How many matches the index is asked for: more than the site will ever
// have entries, which is every match. Asked for no number, FlexSearch hands
// back at most 100 for each text it reads of an entry, the ones where the
// text typed stands earliest, and the site has more entries than that: a
// short text or a common word ("fish") then left entries out of the list,
// and nothing on the page said so.
const EVERY_MATCH = 100000;

/** Indexes `cards` and returns a function from a query to the matching ids. */
export function textSearch(cards) {
  const cardIndex = FlexSearch.Document({
    tokenize: "full",
    document: {
      id: "id",
      index: ["name", "latin", "ability", "keywords"],
    },
  });

  [...cards]
    .sort((a, b) => a.id - b.id)
    .forEach((card) => cardIndex.add({ ...card, keywords: searchKeywords(card) }));

  return (text) => [
    ...new Set(
      cardIndex
        .search(text, { limit: EVERY_MATCH })
        .reduce((acc, item) => [...acc, ...item.result], [])
    ),
  ];
}
