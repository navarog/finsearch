// Checks the three forage fish printed on the ocean mat (Finspan rulebook,
// page 3 setup photo and page 9 "Forage fish"), and that adding them left
// every existing card untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

const raw = readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8");
const cards = JSON.parse(raw);
const forage = cards.filter((card) => card.group === "forage");
const deck = cards.filter((card) => card.group !== "forage");

const EXPECTED = [
  { id: 216, name: "Catalina Goby", latin: "Lythrypnus dalli", length: 1, zone: "sunlight", diveSite: "right", startingToken: "egg" },
  { id: 217, name: "Showy Bristlemouth", latin: "Cyclothone signata", length: 3, zone: "twilight", diveSite: "middle", startingToken: null },
  { id: 218, name: "Glasshead Grenadier", latin: "Hymenocephalus italicus", length: 9, zone: "midnight", diveSite: "left", startingToken: "egg" },
];

test("there are exactly three forage fish with the printed values", () => {
  assert.equal(forage.length, 3);
  for (const want of EXPECTED) {
    const fish = forage.find((card) => card.id === want.id);
    assert.ok(fish, `missing forage fish ${want.name}`);
    assert.equal(fish.name, want.name);
    assert.equal(fish.latin, want.latin);
    assert.equal(fish.length, want.length);
    assert.equal(fish.diveSite, want.diveSite);
    assert.equal(fish.startingToken, want.startingToken);
    for (const zone of ["sunlight", "twilight", "midnight"])
      assert.equal(Boolean(fish[zone]), zone === want.zone, `${want.name} ${zone}`);
    assert.equal(fish.expansion, "base");
    assert.ok(fish.description && fish.description.length > 20);
  }
});

test("forage fish have no cost, points, ability, tags or band", () => {
  const empty = [
    "cardCost", "eggCost", "youngCost", "consuming", "schoolFishCost",
    "points", "abilityType", "ability", "band", "coralCost",
    "Bioluminescent", "Camouflage", "Electric", "Predator", "Venomous",
  ];
  for (const fish of forage)
    for (const field of empty)
      assert.ok(fish[field] === null || fish[field] === 0, `${fish.name} ${field}`);
});

test("existing cards, ids and counts are unchanged", () => {
  assert.equal(deck.length, 215);
  assert.deepEqual(deck.map((card) => card.id), Array.from({ length: 215 }, (_, i) => i + 1));
  const count = (key, value) => deck.filter((card) => card[key] === value).length;
  assert.equal(count("group", "main"), 200);
  assert.equal(count("group", "starter"), 15);
  assert.equal(count("expansion", "base"), 135);
  assert.equal(count("expansion", "sr"), 80);
  for (const card of deck) {
    assert.equal(card.diveSite, null, `${card.name} diveSite`);
    assert.equal(card.startingToken, null, `${card.name} startingToken`);
  }
  // Hash of the 215 cards as they were before the forage fish were added,
  // without the two new columns. Since then only the scientific names of
  // ids 42, 97 and 103 changed (test/latin-names.test.mjs).
  const original = deck.map(({ diveSite, startingToken, ...rest }) => rest);
  const hash = createHash("sha256").update(JSON.stringify(original)).digest("hex");
  assert.equal(hash, "01369264bd429e4d80132ea1a26f211f4c9e68cfc114174feef01995700297b9");
});

test("points stay whole numbers in the generated JSON", () => {
  assert.doesNotMatch(raw, /"points":\s*-?\d+\.\d/);
});

test("ids are unique and forage fish sort after every card", () => {
  const ids = cards.map((card) => card.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Math.min(...forage.map((f) => f.id)) > Math.max(...deck.map((c) => c.id)));
});

test("CLAUDE.md names the Jest tests that exist", () => {
  // The header counts, the forage panel and the forage search are tested
  // only with Jest, so the notes must not say there are no Jest tests.
  const src = new URL("../src/", import.meta.url);
  const jest = readdirSync(src, { recursive: true }).filter((f) => /\.test\.jsx?$/.test(f));
  assert.ok(jest.length > 0);
  const notes = readFileSync(new URL("../CLAUDE.md", import.meta.url), "utf8");
  assert.doesNotMatch(notes, /no Jest tests/i);
  for (const file of jest) assert.ok(notes.includes(file.replaceAll("\\", "/")), `CLAUDE.md should name src/${file}`);
});
