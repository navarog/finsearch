// A text search shows every entry that matches (src/search/textSearch.mjs).
// The index hands back at most 100 matches for each text it reads of an
// entry unless it is asked for a number, and the site has more entries than
// that: a short text or a common word then left entries out of the list,
// and nothing on the page said so. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textSearch } from "../src/search/textSearch.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
const search = textSearch(cards);

// What the index reads of an entry: its name, latin name and ability, and
// for the three fish of the ocean mat the extra words they are found by.
const FORAGE_WORDS = "forage fish forager ocean mat";
const textsOf = (card) => [card.name, card.latin, card.ability, card.group === "forage" ? FORAGE_WORDS : ""];

/** The ids of the entries one of whose texts holds `text`, by a plain reading without an index. */
const holding = (text) =>
  cards.filter((card) => textsOf(card).some((own) => String(own ?? "").toLowerCase().includes(text))).map((card) => card.id);

const ascending = (ids) => [...ids].sort((a, b) => a - b);

// Each text stands in more entries than the index hands back unasked, which
// the test holds first: with fewer it would pass whatever the search asks.
for (const [what, text] of [
  ["a short text", "e"],
  ["a common word", "fish"],
]) {
  test(`${what}, "${text}", finds every entry that has it`, () => {
    const expected = holding(text);
    assert.ok(expected.length > 100, `"${text}" stands in ${expected.length} entries; the test needs a text that stands in more than 100`);
    assert.deepEqual(ascending(search(text)), expected);
  });
}

// Made-up entries that all hold one word. 150 is more than the index hands
// back unasked. 1000 is far more than one text of the site's entries has
// matches today: a number that is asked for and is too small (200, say)
// would pass every test above and cut the list of a site with more entries.
for (const count of [150, 1000]) {
  test(`${count} made-up entries that all hold one word are all found`, () => {
    const entries = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: `Made-up Fish ${i + 1}`,
      latin: "Piscis fictus",
      ability: "Draw a card, then tuck one",
    }));
    const all = entries.map((entry) => entry.id);
    const find = textSearch(entries);
    // In the name, in the latin name and in the ability.
    assert.deepEqual(ascending(find("fish")), all);
    assert.deepEqual(ascending(find("fictus")), all);
    assert.deepEqual(ascending(find("tuck")), all);
    // A text of two words, which the index puts together another way.
    assert.deepEqual(ascending(find("made fish")), all);
    // And one of them alone, by its number.
    assert.deepEqual(find(String(count)), [count]);
  });
}
