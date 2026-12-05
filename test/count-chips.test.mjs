// The count chips beside the search field: the rule for a click and the
// words the page says (src/kinds/kinds.mjs), and that every click leaves a
// view the address writes and reads back as it always did. Run with
// `npm run test:data`; e2e/count-chips.spec.mjs tries the chips in a browser.
//
// The same file in wyrmsearch, finsearch and expeditions. The shared files
// are pinned by checksum, like the consent banner's; after an intended
// change to one, make it in all three repos and put the new checksums here
// (sha256sum src/kinds/* e2e/count-chips.spec.mjs). What differs between the
// sites is in e2e/count-chips.site.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  afterClick,
  allShown,
  chipName,
  clickDoes,
  clickSays,
  hiddenMatches,
  isPicked,
  listWords,
  showAll,
  showAlso,
  shownSentence,
} from "../src/kinds/kinds.mjs";
import site from "../e2e/count-chips.site.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const sha256 = (path) => createHash("sha256").update(readFileSync(url(path))).digest("hex");

const SHARED = {
  "src/kinds/kinds.mjs": "e198ec60dca4dc6ec049ab480ba42b015ebf599c1648a48ee3de01072c25ed67",
  "src/kinds/Kinds.jsx": "870acbe9efd7ca69be22e4cf76d93803c452f345f19a6c2476231bd7bd251bca",
  "src/kinds/Kinds.css": "5ab78caecc4924d6d94913e88eafd838d62238bd8da87ac3eb65eb2752720566",
  "e2e/count-chips.spec.mjs": "c1aa519f77dce46bf297d977f49feeae17e7ab6aa4de7311f510fba61e6cb3ca",
};

test("the shared count chip files are the same in all three repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});

// Every selection of `keys`: each kind in the list or not.
const selections = (keys) =>
  Array.from({ length: 2 ** keys.length }, (_, bits) =>
    Object.fromEntries(keys.map((key, i) => [key, !!(bits & (1 << i))]))
  );
const shownOf = (selection) => Object.keys(selection).filter((key) => selection[key]);
const SITE_KEYS = site.kinds.map((kind) => kind.key);
// The sites have three, four and five kinds; the rule is tried on all three sizes.
const SIZES = [["a", "b", "c"], ["a", "b", "c", "d"], ["a", "b", "c", "d", "e"], SITE_KEYS];

test("with every kind in the list, a click on a chip leaves its kind alone", () => {
  for (const keys of SIZES) {
    const all = Object.fromEntries(keys.map((key) => [key, true]));
    for (const key of keys) {
      assert.equal(clickDoes(all, key), "only");
      assert.deepEqual(shownOf(afterClick(all, key)), [key]);
    }
  }
});

test("after that a click adds the kind or takes it out, and the last one out brings all back", () => {
  for (const keys of SIZES)
    for (const selection of selections(keys)) {
      if (allShown(selection)) continue;
      for (const key of keys) {
        const after = afterClick(selection, key);
        const before = shownOf(selection);
        if (!selection[key]) {
          assert.equal(clickDoes(selection, key), "add");
          assert.deepEqual(shownOf(after).sort(), [...before, key].sort());
        } else if (before.length > 1) {
          assert.equal(clickDoes(selection, key), "hide");
          assert.deepEqual(shownOf(after), before.filter((other) => other !== key));
        } else {
          assert.equal(clickDoes(selection, key), "all");
          assert.ok(allShown(after));
        }
        // No click leaves an empty list, and no click changes what kinds there are.
        assert.ok(shownOf(after).length > 0, `${JSON.stringify(selection)} + ${key}`);
        assert.deepEqual(Object.keys(after), keys);
      }
    }
});

test("a click never changes the selection it was given", () => {
  const selection = Object.freeze({ a: true, b: true, c: false });
  for (const key of ["a", "b", "c"]) afterClick(selection, key);
  showAll(selection);
  showAlso(selection, ["c"]);
  assert.deepEqual(selection, { a: true, b: true, c: false });
});

test("a kind is picked when it is in the list and another is not", () => {
  assert.equal(isPicked({ a: true, b: true }, "a"), false);
  assert.equal(isPicked({ a: true, b: false }, "a"), true);
  assert.equal(isPicked({ a: true, b: false }, "b"), false);
  assert.equal(isPicked({ a: false, b: false }, "a"), false);
});

// The fewest clicks on chips from every kind in the list to each selection.
const clicksTo = (keys) => {
  const name = (selection) => keys.map((key) => (selection[key] ? "1" : "0")).join("");
  const start = Object.fromEntries(keys.map((key) => [key, true]));
  const steps = new Map([[name(start), 0]]);
  const queue = [start];
  while (queue.length) {
    const selection = queue.shift();
    for (const key of keys) {
      const next = afterClick(selection, key);
      if (steps.has(name(next))) continue;
      steps.set(name(next), steps.get(name(selection)) + 1);
      queue.push(next);
    }
  }
  return (selection) => steps.get(name(selection));
};

test("one kind alone is one click away; all but one is a click on each of the others", () => {
  for (const keys of SIZES) {
    const clicks = clicksTo(keys);
    for (const key of keys) {
      const only = Object.fromEntries(keys.map((other) => [other, other === key]));
      const allBut = Object.fromEntries(keys.map((other) => [other, other !== key]));
      assert.equal(clicks(only), 1, `only ${key} of ${keys.length}`);
      assert.equal(clicks(allBut), keys.length - 1, `all but ${key} of ${keys.length}`);
    }
    // Every list that is not empty can be reached with the chips alone.
    for (const selection of selections(keys))
      if (shownOf(selection).length) assert.ok(clicks(selection) !== undefined, JSON.stringify(selection));
  }
});

test("Show all is every kind, from any selection; the note's button adds kinds and takes none out", () => {
  for (const keys of SIZES)
    for (const selection of selections(keys)) {
      assert.ok(allShown(showAll(selection)));
      const out = keys.filter((key) => !selection[key]);
      assert.deepEqual(shownOf(showAlso(selection, out.slice(0, 1))).sort(), [...shownOf(selection), ...out.slice(0, 1)].sort());
    }
});

const DRAGON = { key: "Dragon", one: "dragon card", many: "dragon cards" };
const GUILD = { key: "Guild", one: "guild tile", many: "guild tiles" };
const MECH = { key: "mech", one: "mech", many: "mechs", tip: "mechs (mech mats, not cards)" };
const THREE = [DRAGON, GUILD, MECH];
const all3 = { Dragon: true, Guild: true, mech: true };

test("lists of words read as a person writes them", () => {
  assert.equal(listWords([]), "");
  assert.equal(listWords(["mechs"]), "mechs");
  assert.equal(listWords(["item cards", "mechs"]), "item cards and mechs");
  assert.equal(listWords(["item cards", "quest cards", "mechs"]), "item cards, quest cards and mechs");
});

test("a chip's tooltip says what a click will do, with the kind's longer name", () => {
  assert.equal(clickSays("only", DRAGON), "Show only dragon cards");
  assert.equal(clickSays("add", DRAGON), "Also show dragon cards");
  assert.equal(clickSays("hide", DRAGON), "Hide dragon cards");
  assert.equal(clickSays("all", DRAGON), "Show all again");
  assert.equal(clickSays("only", MECH), "Show only mechs (mech mats, not cards)");
});

test("a chip's name says what it counts, whether that is hidden, and what a click will do", () => {
  assert.equal(chipName(MECH, 7, all3), "7 mechs: show only mechs (mech mats, not cards)");
  assert.equal(chipName(MECH, 1, all3), "1 mech: show only mechs (mech mats, not cards)");
  assert.equal(chipName(DRAGON, 0, all3), "0 dragon cards: show only dragon cards");
  const onlyMechs = { Dragon: false, Guild: false, mech: true };
  assert.equal(chipName(MECH, 7, onlyMechs), "7 mechs: show all again");
  assert.equal(chipName(GUILD, 8, onlyMechs), "8 guild tiles, hidden: also show guild tiles");
  assert.equal(chipName(GUILD, 1, onlyMechs), "1 guild tile, hidden: also show guild tiles");
  const noDragons = { Dragon: false, Guild: true, mech: true };
  assert.equal(chipName(GUILD, 8, noDragons), "8 guild tiles: hide guild tiles");
});

test("the line under the chips names the kinds in the list, in the chips' order", () => {
  assert.equal(shownSentence(THREE, all3), "");
  assert.equal(shownSentence(THREE, { Dragon: false, Guild: false, mech: true }), "Showing only mechs.");
  assert.equal(
    shownSentence(THREE, { mech: true, Guild: false, Dragon: true }),
    "Showing only dragon cards and mechs."
  );
  assert.equal(shownSentence(THREE, { Dragon: false, Guild: false, mech: false }), "Nothing is shown.");
});

test("the note for an empty list counts what the kinds that are out would add, and names them", () => {
  assert.equal(hiddenMatches(THREE, undefined), null);
  assert.equal(hiddenMatches(THREE, null), null);
  assert.equal(hiddenMatches(THREE, {}), null);
  assert.equal(hiddenMatches(THREE, { Dragon: [], mech: [] }), null);
  assert.deepEqual(hiddenMatches(THREE, { Dragon: [], mech: [4] }), {
    sentence: "1 match is hidden.",
    button: "Show mechs",
    kinds: ["mech"],
  });
  assert.deepEqual(hiddenMatches(THREE, { mech: [4], Dragon: [1, 2], Guild: [] }), {
    sentence: "3 matches are hidden.",
    button: "Show dragon cards and mechs",
    kinds: ["Dragon", "mech"],
  });
  // The text matched nothing at all: what is hidden are the closest names.
  assert.equal(hiddenMatches(THREE, { mech: [4] }, true).sentence, "Nothing matches. The closest name is hidden.");
  assert.equal(
    hiddenMatches(THREE, { mech: [4], Guild: [9] }, true).sentence,
    "Nothing matches. The closest names are hidden."
  );
});

// This site: its chips, and its own address.

test("the site's chips are the kinds of its view, in the same order", () => {
  assert.deepEqual(SITE_KEYS, Object.keys(site.defaultSelection()));
  assert.ok(allShown(site.defaultSelection()), "every kind is in the list to begin with");
  // The words the browser test expects are the words the page is given.
  const search = readFileSync(url("src/search/Search.jsx"), "utf8");
  for (const kind of site.kinds)
    for (const field of ["key", "one", "many", "tip"])
      if (kind[field]) assert.ok(search.includes(`${field}: "${kind[field]}"`), `Search.jsx: ${field}: "${kind[field]}"`);
});

test("the view after any click is written to the address and read back the same", () => {
  for (const selection of selections(SITE_KEYS))
    for (const key of SITE_KEYS) {
      const after = afterClick(selection, key);
      assert.deepEqual(site.fromSearch(site.toSearch(after)), after, `${JSON.stringify(selection)} + ${key}`);
    }
});

test("the first click writes one kind, Show all writes the plain address", () => {
  for (const kind of site.kinds) {
    const only = afterClick(site.defaultSelection(), kind.key);
    assert.equal(site.toSearch(only), `${site.param}=${kind.address}`);
    assert.equal(site.toSearch(showAll(only)), "");
    assert.equal(site.toSearch(afterClick(only, kind.key)), "", "the only chip left brings all back");
  }
});

test("an address that listed kinds before lists the same kinds now", () => {
  // The address is read by the site's own function, which the chips did not
  // change: each kind is in the list exactly when the address names it.
  for (const selection of selections(SITE_KEYS)) {
    if (allShown(selection)) continue;
    const named = site.kinds.filter((kind) => selection[kind.key]).map((kind) => kind.address);
    assert.deepEqual(site.fromSearch(`?${site.param}=${named.join(",")}`), selection, named.join(","));
  }
  assert.deepEqual(site.fromSearch(""), site.defaultSelection());
});
