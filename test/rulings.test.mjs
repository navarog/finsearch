// Data checks for the rulings shown on cards. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PATHS,
  loadSource,
  buildShipped,
  buildPending,
  serialize,
} from "../scripts/rulings/build.mjs";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const cards = read(new URL("../src/assets/cards.json", import.meta.url));
const cardsById = new Map(cards.map((c) => [c.id, c]));
const corpus = read(new URL("../scripts/rulings/stonemaier-comments.json", import.meta.url));
const faq = read(new URL("../scripts/rulings/stonemaier-faq.json", import.meta.url));
const source = loadSource();
const shipped = read(PATHS.shipped);
const pending = read(PATHS.pending);
const norm = (s) => s.replace(/\s+/g, " ").trim();

test("every shown ruling points to an existing card", () => {
  for (const id of Object.keys(shipped)) {
    assert.ok(cardsById.has(Number(id)), `no card with id ${id}`);
  }
});

test("every shown ruling has text and only stonemaiergames.com sources", () => {
  for (const [id, rulings] of Object.entries(shipped)) {
    assert.ok(rulings.length > 0, `card ${id} has an empty list`);
    for (const r of rulings) {
      assert.ok(r.text && r.text.trim().length > 0, `${r.id}: empty text`);
      assert.ok(r.sources.length > 0, `${r.id}: no source`);
      for (const s of r.sources) {
        assert.match(s.url, /^https:\/\/stonemaiergames\.com\//, `${r.id}: ${s.url}`);
      }
    }
  }
});

test("nothing from the pending file is shown", () => {
  const shown = new Set(Object.values(shipped).flat().map((r) => r.id));
  assert.ok(pending.length > 0);
  for (const p of pending) {
    assert.ok(!shown.has(p.id), `${p.id} is pending but shown`);
    assert.ok(p.reason && p.reason.trim(), `${p.id}: pending without a reason`);
  }
});

test("only high-confidence card rulings are shown", () => {
  const byId = new Map(source.map((r) => [r.id, r]));
  for (const r of Object.values(shipped).flat()) {
    const src = byId.get(r.id);
    assert.ok(src, `${r.id} is not in rulings.json`);
    assert.equal(src.scope, "card", `${r.id} is a general ruling`);
    assert.equal(src.confidence, "high", `${r.id} is not rated high`);
  }
});

test("shipped and pending files are up to date with rulings.json", () => {
  assert.equal(readFileSync(PATHS.shipped, "utf8"), serialize(buildShipped(source)),
    "run node scripts/rulings/build.mjs");
  assert.equal(readFileSync(PATHS.pending, "utf8"), serialize(buildPending(source)),
    "run node scripts/rulings/build.mjs");
});

test("card ids and names in rulings.json agree with cards.json", () => {
  for (const r of source.filter((r) => r.scope === "card")) {
    assert.ok(r.cards.length > 0, r.id);
    for (const c of r.cards) {
      const card = cardsById.get(c.id);
      assert.ok(card, `${r.id}: no card ${c.id}`);
      assert.equal(c.name, card.name, `${r.id}: card ${c.id}`);
    }
  }
});

test("every quote is in the cited comment, and high rulings cite only the publisher", () => {
  const ids = new Set();
  for (const r of source) {
    assert.ok(!ids.has(r.id), `duplicate id ${r.id}`);
    ids.add(r.id);
    assert.ok(["high", "medium", "low"].includes(r.confidence), r.id);
    assert.ok(r.sources.length > 0, r.id);
    for (const s of r.sources) {
      if (s.faq) {
        const entry = faq.entries.find((e) => e.question === s.faq);
        assert.ok(entry, `${r.id}: FAQ entry not found`);
        assert.ok(norm(entry.question + " " + entry.answer).includes(norm(s.quote)), `${r.id}: FAQ quote`);
        continue;
      }
      const c = corpus.comments[String(s.comment)];
      assert.ok(c, `${r.id}: comment ${s.comment} not in the corpus`);
      assert.equal(s.url, c.link, `${r.id}: url of ${s.comment}`);
      assert.equal(s.role, c.role, `${r.id}: role of ${s.comment}`);
      assert.ok(norm(c.text).includes(norm(s.quote)), `${r.id}: quote not in comment ${s.comment}`);
      if (r.confidence === "high") {
        assert.equal(c.role, "publisher", `${r.id}: high ruling cites ${c.author} (${c.role})`);
      }
    }
  }
});

test("a shown ruling lists each source link once", () => {
  // The dialog keys its source links by URL.
  for (const r of Object.values(shipped).flat()) {
    const urls = r.sources.map((s) => s.url);
    assert.equal(new Set(urls).size, urls.length, `${r.id} repeats a source`);
  }
});

test("rulings about the ocean mat attach to the three forage fish", () => {
  // The forage fish printed on the mat are entries without card numbers.
  // A ruling about them must reach all three, and the guest-only answer
  // that they count for every ability stays pending.
  const forage = cards.filter((c) => c.group === "forage").map((c) => c.id);
  assert.equal(forage.length, 3);
  for (const id of ["m-forage-egg", "m-forage-covered"]) {
    for (const card of forage) {
      assert.ok((shipped[card] ?? []).some((r) => r.id === id), `${id} is not on card ${card}`);
    }
  }
  assert.ok(pending.some((p) => p.id === "m-forage-abilities"));
});

test("the Kawakawa does not show the egg-on-each-fish answer", () => {
  // Answer 141434 says an egg on each fish in the blue dive site, but the
  // card data has no "on each". Shown, the ruling would contradict the card,
  // so it waits in pending.json until the printed card is checked.
  const kawakawa = cards.find((c) => c.name === "Kawakawa");
  assert.ok(!/on each/.test(kawakawa.ability), "card data changed: review c-kawakawa");
  assert.equal(shipped[kawakawa.id], undefined);
  assert.ok(pending.some((p) => p.id === "c-kawakawa"));
});
