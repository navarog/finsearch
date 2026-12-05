// What e2e/count-chips.spec.mjs and test/count-chips.test.mjs need to know of
// this site: its count chips in the order they are drawn, with the words the
// page says for each and its name in the address, and searches to try them
// with. The spec and the test are the same in wyrmsearch, finsearch and
// expeditions; this file is each site's own. No Playwright in here, so the
// data test can read it too.
import { readFileSync } from "node:fs";
import { defaultQuery, fromSearchParams, toSearchParams } from "../src/search/filters.mjs";

const entries = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));

export default {
  // The parameter of the address that lists the decks in the list.
  param: "deck",
  kinds: [
    { key: "main", address: "main", one: "main card", many: "main cards" },
    { key: "starter", address: "starter", one: "starter card", many: "starter cards" },
    {
      key: "forage",
      address: "forage",
      one: "forage fish",
      many: "forage fish",
      tip: "forage fish printed on the ocean mat",
    },
  ].map((kind) => ({ ...kind, total: entries.filter((entry) => entry.group === kind.key).length })),

  /** The kind of every entry on screen, in the order of the list. */
  kindsOnScreen: (page) =>
    page.locator(".cards-container .card").evaluateAll((cards) =>
      cards.map((card) =>
        // A forage fish has its own frame, a starter card its two marked corners.
        card.classList.contains("forage") ? "forage" : card.querySelector(".corner-overlay") ? "starter" : "main"
      )
    ),

  // A text that finds one entry, and the kind of that entry.
  one: { text: "Tomato Clownfish", kind: "main" },
  // A misspelt name: a kind that holds one of the closest names, and one
  // that holds no name near it.
  typo: { text: "anglerfsh", kind: "starter", without: "forage" },

  // The view's own functions, for the data test: the selection of decks
  // as the address writes it and reads it back.
  toSearch: (selection) => toSearchParams({ ...defaultQuery(), group: selection }),
  fromSearch: (search) => fromSearchParams(search).group,
  defaultSelection: () => defaultQuery().group,
};
