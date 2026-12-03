// Name suggestions for a search that finds nothing (src/suggest/suggest.mjs),
// driven by the typo set in test/fixtures/typo-search.json (written by
// scripts/typo-fixture.mjs: misspellings of every named entry, each with the
// entry it means, and control queries).
//
// The same file in wyrmsearch, finsearch and expeditions. The shared files are
// pinned by checksum, like the consent banner's; after an intended change to
// one, make it in all three repos and put the new checksums here
// (sha256sum src/suggest/* scripts/typo-fixture.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { nameSuggester, suggestIds, SUGGESTION_LIMIT } from "../src/suggest/suggest.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(url(path), "utf8"));
const sha256 = (path) => createHash("sha256").update(readFileSync(url(path))).digest("hex");

const SHARED = {
  "src/suggest/suggest.mjs": "cf5baaeeb68ea747727e5d91aa6b56554ae7475a288f3fda96a604a700f2f2fc",
  "src/suggest/SuggestionNote.jsx": "afddcb93199a8773ab00cd5a622670361338a00bafb6bcc687aac4c71508aaf3",
  "src/suggest/Suggest.css": "058e7c2ce890d52a95fcaa74208da2a83e6d9f54dd038f2ed7c5738d864a3499",
  "scripts/typo-fixture.mjs": "4569852aacf79c32dbc6174c22ff606d7bcfbd0c4d3bfd99055343c48842ce12",
};

const site = readJson("package.json").name;

// Each site's search as the page runs it with the panel at its defaults: the
// same text index, then (when the text matched nothing) the same suggestions,
// else the site's default order. The filters are all on by default, so every
// entry passes them.
const SITES = {
  wyrmsearch: async () => {
    const { textSearch } = await import("../src/search/textSearch.mjs");
    const cards = readJson("src/assets/cards.json");
    // As src/tiles/tiles.js joins them (it imports JSON, which Node cannot
    // without an import attribute the app's build does not take).
    const tiles = readJson("src/assets/tiles.json").map((tile, index) => ({
      ...tile,
      ability: [...(tile.rows || []).map((row) => row.text), ...(tile.note ? [tile.note] : [])].join(" "),
      sort_id: cards.length + index,
    }));
    const entries = [...cards, ...tiles];
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    return { entries, search: textSearch(entries), sort: (ids) => [...ids].sort((a, b) => byId.get(a).sort_id - byId.get(b).sort_id) };
  },
  finsearch: async () => {
    const { textSearch } = await import("../src/search/textSearch.mjs");
    const { sortIds } = await import("../src/search/filters.mjs");
    const entries = readJson("src/assets/cards.json");
    const byId = Object.fromEntries(entries.map((entry) => [entry.id, entry]));
    return { entries, search: textSearch(entries), sort: (ids) => sortIds(ids, byId) };
  },
  expeditions: async () => {
    const { createIndex, searchIds } = await import("../src/search/textSearch.mjs");
    const cards = readJson("src/assets/cards.json");
    const mechs = readJson("src/assets/mechs.json");
    const index = createIndex();
    // In the order Search.jsx adds them.
    [...cards, ...mechs].forEach((entry) => index.add(entry));
    const entries = [...cards, ...mechs].sort((a, b) => a.id - b.id);
    // The order of handleSearch in Search.jsx.
    const typeOrder = { character: 0, companion: 0, item: 1, meteorite: 2, quest: 3, mech: 4 };
    const order = (a, b) =>
      typeOrder[a.type] - typeOrder[b.type] || a.number - b.number || a.team - b.team || a.id - b.id;
    return { entries, search: (text) => searchIds(index, text), sort: (ids) => [...ids].sort((a, b) => order(entries[a], entries[b])) };
  },
};

const { entries, search, sort } = await SITES[site]();
const names = nameSuggester(entries);

/** What the page shows for `text`, in order, and whether it says it guessed. */
const show = (text, allowed = () => true) => {
  const hits = search(text);
  if (text && !hits.length) return suggestIds(names, text, allowed);
  return { ids: sort(hits.filter(allowed)), guess: false };
};

const fixture = readJson("test/fixtures/typo-search.json");
const controls = readJson("test/fixtures/typo-controls.json").results;

// The share of the typo set whose entry is shown first and in the first six,
// before (text search only) and with the suggestions, as counts. Measured when
// the suggestions were added; a change that lowers either "after" count fails
// here, and one that raises it should raise the floor in the same commit.
const FLOORS = {
  wyrmsearch: { typos: 1931, before: { first: 62, six: 73 }, after: { first: 1658, six: 1843 } },
  finsearch: { typos: 1488, before: { first: 50, six: 54 }, after: { first: 1355, six: 1472 } },
  expeditions: { typos: 788, before: { first: 36, six: 39 }, after: { first: 753, six: 773 } },
};

// Control queries that found nothing before and now show something: words the
// card text does not have, close to a name. Any other one starting to show
// something fails here.
const NEWLY_SHOWING = {
  // [Egg] on your player mat; Vampiric Horned Dragon; Southern Mammoth Ridgedragon
  wyrmsearch: ["eggs", "vampire", "mmmm"],
  // White Suckerfish
  finsearch: ["tuck"],
  // Charterstone; Synergy Halo; Gearstone and four quests; two quests; Voltan
  expeditions: ["character", "heal", "bear", "tractor", "volcano"],
};

test("the shared suggestion files are the same in all three repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});

test("the typo fixture is up to date with the card data", () => {
  execFileSync(process.execPath, [fileURLToPath(url("scripts/typo-fixture.mjs")), "--check"], { stdio: "pipe" });
});

test("the matcher forgives a wrong letter, a swap, a dropped letter and a doubled one", () => {
  const suggester = nameSuggester([
    { id: 1, name: "Genial Mothdragon" },
    { id: 2, name: "Redwood Lung Dragon" },
    { id: 3, name: "Odin’s Wrath" },
    { id: 4, name: "\"Friendly\" Ruffed Red Dragon" },
    { id: 5, name: "[Egg] on your player mat" },
    { id: 6, name: "Swift Lung Dragon" },
    { id: 7, name: null },
  ]);
  const ids = (query) => suggester.suggest(query, SUGGESTION_LIMIT).map((suggestion) => suggestion.id);
  assert.deepEqual(ids("mothdragn"), [1]);
  assert.deepEqual(ids("mtohdragon"), [1]);
  assert.deepEqual(ids("mothdraggon"), [1]);
  assert.deepEqual(ids("genail"), [1]);
  // Any run of words, with or without its spaces, apostrophes, quotes and icon brackets.
  assert.deepEqual(ids("lung dragn"), [2, 6]);
  assert.deepEqual(ids("redwoodlung dragon"), [2]);
  assert.deepEqual(ids("odins wrth"), [3]);
  assert.deepEqual(ids("friendly ruffd"), [4]);
  assert.deepEqual(ids("egg on yuor"), [5]);
  // The start of a word typed one key at a time.
  assert.deepEqual(ids("mothdrga"), [1]);
});

test("the matcher ranks a whole word above the start of a longer one", () => {
  const ranked = nameSuggester([{ id: 1, name: "Moleskin" }, { id: 2, name: "Mole" }]).suggest("mloe", 6);
  assert.deepEqual(ranked.map((suggestion) => suggestion.id), [2, 1]);
  assert.ok(ranked[0].score < ranked[1].score);
});

test("the matcher wants a whole word exactly below four letters, and nothing below two", () => {
  const short = nameSuggester([{ id: 1, name: "Mole" }, { id: 2, name: "Eel" }, { id: 3, name: "Eelpout" }]);
  assert.deepEqual(short.suggest("eel", 6).map((suggestion) => suggestion.id), [2]);
  assert.deepEqual(short.suggest("eek", 6), []);
  assert.deepEqual(short.suggest("ee", 6), []);
  assert.deepEqual(short.suggest("e", 6), []);
});

test("the matcher offers nothing for no letters at all, or for nothing close", () => {
  const suggester = nameSuggester([{ id: 1, name: "Genial Mothdragon" }]);
  for (const query of ["", "125", "?!?!", "pizza", "moth dragon of the deep sea"])
    assert.deepEqual(suggester.suggest(query, 6), [], query);
});

test("guesses go through the filters before they are cut to six", () => {
  const suggester = nameSuggester(
    Array.from({ length: 10 }, (_, i) => ({ id: i, name: `Lung Dragon ${"x".repeat(i)}` }))
  );
  // The six closest are all filtered out; the next ones that pass are shown.
  const { ids, guess } = suggestIds(suggester, "lung dragn", (id) => id >= 6);
  assert.deepEqual(ids, [6, 7, 8, 9]);
  assert.equal(guess, true);
  // Nothing that passes: nothing shown, and no note.
  assert.deepEqual(suggestIds(suggester, "lung dragn", () => false), { ids: [], guess: false });
});

test("an exact whole word of a name is shown without the guess note", () => {
  const suggester = nameSuggester([{ id: 1, name: "Odin’s Wrath" }, { id: 2, name: "Wraith" }]);
  assert.deepEqual(suggestIds(suggester, "wrath", () => true), { ids: [1], guess: false });
});

test(`on ${site}, the typo set shows the intended entry at least as often as measured`, () => {
  const tally = (rank) => {
    let first = 0;
    let six = 0;
    for (const typo of fixture.typos) {
      const ids = rank(typo.query);
      if (ids[0] === typo.id) first++;
      if (ids.slice(0, SUGGESTION_LIMIT).includes(typo.id)) six++;
    }
    return { first, six };
  };
  const before = tally((query) => sort(search(query)));
  const after = tally((query) => show(query).ids);
  const floor = FLOORS[site];
  const percent = (count) => `${((100 * count) / fixture.typos.length).toFixed(1)}%`;
  console.log(
    `${site}: ${fixture.typos.length} typos; before ${before.first} first (${percent(before.first)}), ` +
      `${before.six} in six (${percent(before.six)}); after ${after.first} first (${percent(after.first)}), ` +
      `${after.six} in six (${percent(after.six)})`
  );
  assert.equal(fixture.typos.length, floor.typos, "the typo set changed; measure again and update FLOORS");
  assert.deepEqual(before, floor.before, "the text search alone changed; measure again and update FLOORS");
  assert.ok(after.first >= floor.after.first, `first: ${after.first} < ${floor.after.first}`);
  assert.ok(after.six >= floor.after.six, `in the first six: ${after.six} < ${floor.after.six}`);
});

test(`on ${site}, every control query that found something returns exactly what it did`, () => {
  assert.equal(controls.length, fixture.controls.length);
  for (const { query, ids } of controls) {
    if (!ids.length) continue;
    assert.deepEqual(search(query), ids, query);
    assert.deepEqual(show(query), { ids: sort(ids), guess: false }, query);
  }
});

test(`on ${site}, the control queries that found nothing still find nothing, but for the known few`, () => {
  const showing = controls
    .filter(({ ids }) => !ids.length)
    .filter(({ query }) => show(query).ids.length)
    .map(({ query }) => query);
  console.log(`${site}: ${showing.length} of ${controls.filter(({ ids }) => !ids.length).length} empty controls now show something: ${showing.join(", ")}`);
  assert.deepEqual(showing, NEWLY_SHOWING[site]);
});

test(`on ${site}, a text whose matches the filters remove gets no guess`, () => {
  // Some control text matches entries; with a filter that removes every one of
  // them, the page is empty, and the suggestions do not step in.
  const { query, ids } = controls.find((control) => control.ids.length);
  const hidden = new Set(ids);
  assert.deepEqual(show(query, (id) => !hidden.has(id)), { ids: [], guess: false });
});

test(`on ${site}, a guess is never an entry the filters remove`, () => {
  const typo = fixture.typos.find((t) => !search(t.query).length && show(t.query).ids[0] === t.id);
  const { ids } = show(typo.query, (id) => id !== typo.id);
  assert.ok(!ids.includes(typo.id), typo.query);
});
