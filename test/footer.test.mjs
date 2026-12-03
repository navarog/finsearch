// The footer links the four card searches. Their list is src/footer/sites.json,
// and the same file is in all three React repos (wyrmsearch, finsearch,
// expeditions). This test is the same in each of them: it pins the whole
// list, so changing an address in one repo fails here until all three files
// (and this pinned copy in each repo) say the same.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const SITES = [
  {
    id: "wingsearch",
    game: "Wingspan",
    url: "https://navarog.github.io/wingsearch/",
    source: "https://github.com/navarog/wingsearch",
    gamePage: "https://stonemaiergames.com/games/wingspan/",
    faq: "https://stonemaiergames.com/games/wingspan/rules/",
  },
  {
    id: "wyrmsearch",
    game: "Wyrmspan",
    url: "https://navarog.github.io/wyrmsearch/",
    source: "https://github.com/navarog/wyrmsearch",
    gamePage: "https://stonemaiergames.com/games/wyrmspan/",
    faq: "https://stonemaiergames.com/games/wyrmspan/rules-faq/",
  },
  {
    id: "finsearch",
    game: "Finspan",
    url: "https://navarog.github.io/finsearch/",
    source: "https://github.com/navarog/finsearch",
    gamePage: "https://stonemaiergames.com/games/finspan/",
    faq: "https://stonemaiergames.com/games/finspan/rules-faq/",
  },
  {
    id: "expeditions",
    game: "Expeditions",
    url: "https://navarog.github.io/expeditions/",
    source: "https://github.com/navarog/expeditions",
    gamePage: "https://stonemaiergames.com/games/expeditions/",
    faq: "https://stonemaiergames.com/games/expeditions/rules-faq/",
  },
];

const sites = JSON.parse(read("src/footer/sites.json"));
const current = JSON.parse(read("package.json")).name;

test("sites.json is the shared list of the four card searches", () => {
  assert.deepEqual(sites, SITES);
});

test("this repo is in the list under its own address", () => {
  const site = sites.find((s) => s.id === current);
  assert.ok(site, `package.json name "${current}" is not in sites.json`);
  const canonical = read("public/index.html").match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(site.url, canonical, "sites.json address and the canonical link differ");
  assert.equal(site.source, `https://github.com/navarog/${current}`);
});

test("the app tells the footer and the note which site this is", () => {
  const app = read("src/App.js");
  const ids = [...app.matchAll(/<(?:Footer|SiteNote)\s+site="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, [current, current], "expected one SiteNote and one Footer for this site");
});
