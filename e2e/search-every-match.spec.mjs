// A text search lists every entry that matches, in the real build. The index
// behind the search hands back at most 100 matches for each text it reads of
// an entry unless it is asked for a number (src/search/textSearch.mjs), and
// "fish" stands in more entries than that: the list then left some of them
// out, and nothing on the page said so. Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

const entries = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));

const TEXT = "fish";

// The entries one of whose texts holds it, by the plain reading of
// test/search-every-match.test.mjs: the name, the latin name, the ability,
// and for the three fish of the ocean mat the extra words they are found by.
// In the order of the list, which is by number.
const FORAGE_WORDS = "forage fish forager ocean mat";
const textsOf = (entry) => [entry.name, entry.latin, entry.ability, entry.group === "forage" ? FORAGE_WORDS : ""];
const MATCHING = entries
  .filter((entry) => textsOf(entry).some((own) => String(own ?? "").toLowerCase().includes(TEXT)))
  .sort((a, b) => a.id - b.id);

const cards = (page) => page.locator(".cards-container .card");
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });

// The count chips beside the field count the list by deck, in this order.
const DECKS = ["main", "starter", "forage"];
const counted = (page) =>
  page.locator(".search-count").evaluateAll((chips) => chips.map((chip) => parseInt(chip.textContent, 10)));

test(`a search for "${TEXT}" lists every entry that has it`, async ({ page }) => {
  // More than the index hands back unasked: with fewer, this would pass
  // whatever the search asks.
  expect(MATCHING.length, `the entries that hold "${TEXT}"`).toBeGreaterThan(100);

  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
  await searchBox(page).fill(TEXT);

  // The chips count the whole list, before any of it is scrolled to.
  await expect
    .poll(() => counted(page), { message: "the count chips: main cards, starter cards, forage fish" })
    .toEqual(DECKS.map((deck) => MATCHING.filter((entry) => entry.group === deck).length));

  // The list shows thirty entries more each time its end is reached.
  const toTheEnd = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return cards(page).count();
  };
  await expect.poll(toTheEnd, { intervals: [100], message: `the cards "${TEXT}" finds` }).toBe(MATCHING.length);
  await expect(cards(page).locator(".title")).toHaveText(MATCHING.map((entry) => entry.name));
  expectHealthyPage(page);
});
