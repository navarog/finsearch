// The text search: a FlexSearch index over the name, latin name and ability
// text of every card. Kept out of Search.jsx so that `npm run test:data` can run
// the very same search in Node (test/typo-search.test.mjs).
import FlexSearch from "flexsearch";

// Extra search words for entries that are not cards, so that "forage" or
// "mat" finds the fish printed on the ocean mat.
const searchKeywords = (card) =>
  card.group === "forage" ? "forage fish forager ocean mat" : "";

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
        .search(text)
        .reduce((acc, item) => [...acc, ...item.result], [])
    ),
  ];
}
