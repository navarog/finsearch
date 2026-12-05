// What e2e/count.spec.mjs needs to know of this site. The spec is the same
// in wyrmsearch, finsearch and expeditions; this file is each site's own.
import { expect, openFilters } from "./fixtures.mjs";
import { FILTERS, VIEW_PARAMS } from "../src/search/filters.mjs";

// The parameters of the address that the filter panel writes: one for each
// of its groups (the decks are the count chips' own) and the sorting.
const PANEL = [...FILTERS.map((filter) => filter.param).filter((param) => param !== "deck"), "sort"];

export default {
  /**
   * An address of this site with `word` in every place a visitor's own words
   * or choices can stand: the search text and each other parameter of the
   * view, a parameter that is not the site's, the name the search text had
   * at first (`q`, which the site takes out of the address when it loads),
   * and the fragment.
   */
  addressWith: (word) => `./?${[...VIEW_PARAMS, "utm_source", "q"].map((name) => `${name}=${word}`).join("&")}#${word}`,

  // A parameter of the view whose list is short, so the footer is on the page.
  short: "deck=starter",

  /**
   * The site's own filters, each switched once: the last chip of every group
   * of the panel, and of the sorting. Each one is a change of the address.
   */
  useFilters: async (page) => {
    await openFilters(page);
    const groups = page.locator("#panel1-content").getByRole("group");
    await expect(groups).toHaveCount(PANEL.length);
    for (const group of await groups.all()) await group.locator(".row").getByRole("button").last().click();
    await expect.poll(() => [...new URL(page.url()).searchParams.keys()], { message: "the address" }).toEqual(expect.arrayContaining(PANEL));
  },

  /**
   * The controls beside the question on a first visit, the count chips
   * aside: the arrow that opens the panel above it, and the "Has rulings"
   * switch under it.
   */
  nearTheQuestion: (page) => [page.locator("#panel1-header").getByTestId("ExpandMoreIcon"), page.locator(".rulings-filter label")],
};
