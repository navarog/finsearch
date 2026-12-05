// Three scientific names lacked the "h" of "-ichthys" (the Greek word for
// fish) until December 2026. They are spelt here as Wikidata's item for each
// species states its taxon name, read on 5 Dec 2026. The site shows the
// scientific name on each card and its text search reads it, so a visitor
// who typed the species' name found nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textSearch } from "../src/search/textSearch.mjs";

const cards = JSON.parse(
  readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8")
);

const NAMES = [
  { id: 42, name: "European Flounder", latin: "Platichthys flesus", item: "Q214034" },
  { id: 97, name: "Rockmover Wrasse", latin: "Novaculichthys taeniourus", item: "Q2704903" },
  { id: 103, name: "Silver Lightfish", latin: "Phosichthys argenteus", item: "Q2061049" },
];

test("the three scientific names are spelt with the h of -ichthys", () => {
  for (const want of NAMES) {
    const card = cards.find((entry) => entry.id === want.id);
    assert.ok(card, `no card with id ${want.id}`);
    assert.equal(card.name, want.name, `id ${want.id}`);
    assert.equal(card.latin, want.latin, `${want.name} (Wikidata ${want.item})`);
  }
});

test("the search finds each of the three fish by its scientific name", () => {
  // The page's own index (src/search/textSearch.mjs), as Search.jsx builds it.
  const search = textSearch(cards);
  for (const { id, name, latin } of NAMES) {
    const genus = latin.split(" ")[0];
    for (const text of [genus, genus.toLowerCase(), latin])
      assert.ok(search(text).includes(id), `"${text}" does not find ${name}`);
  }
});
