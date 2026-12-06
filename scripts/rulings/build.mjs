#!/usr/bin/env node
// Builds the files the app and the review queue read from rulings.json:
//
//   src/assets/rulings.json      card rulings rated "high", keyed by card id;
//                                this is all the app ever shows
//   scripts/rulings/pending.json rulings not rated "high", with the reason
//                                each one waits for review
//
// General rulings (scope "general") rated high are kept in rulings.json but
// not shown: the app only shows rulings about a card, on that card.
//
// rulings.json is the source, and the file to edit (its README.md says how
// the texts in it were written). Run this after editing it:
//
//   node scripts/rulings/build.mjs
//
// test/rulings.test.mjs fails if the two outputs are out of date.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const PATHS = {
  source: join(HERE, "rulings.json"),
  shipped: join(HERE, "..", "..", "src", "assets", "rulings.json"),
  pending: join(HERE, "pending.json"),
};

export function loadSource() {
  return JSON.parse(readFileSync(PATHS.source, "utf8")).rulings;
}

export function isShown(ruling) {
  return ruling.scope === "card" && ruling.confidence === "high";
}

export function buildShipped(rulings) {
  const byCard = {};
  for (const r of rulings.filter(isShown)) {
    for (const card of r.cards) {
      (byCard[card.id] ??= []).push({
        id: r.id,
        text: r.text,
        sources: r.sources.map((s) => ({ url: s.url, author: s.author, date: s.date })),
      });
    }
  }
  const sorted = {};
  for (const id of Object.keys(byCard).sort((a, b) => a - b)) sorted[id] = byCard[id];
  return sorted;
}

export function buildPending(rulings) {
  return rulings
    .filter((r) => r.confidence !== "high")
    .map((r) => ({
      id: r.id,
      scope: r.scope,
      ...(r.cards ? { cards: r.cards } : {}),
      confidence: r.confidence,
      reason: r.reason,
      text: r.text,
      sources: r.sources.map((s) => s.url),
    }));
}

export const serialize = (data) => JSON.stringify(data, null, 1) + "\n";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rulings = loadSource();
  const shipped = buildShipped(rulings);
  const pending = buildPending(rulings);
  writeFileSync(PATHS.shipped, serialize(shipped));
  writeFileSync(PATHS.pending, serialize(pending));
  const shown = rulings.filter(isShown).length;
  console.log(
    `${shown} card rulings shown on ${Object.keys(shipped).length} cards; ` +
      `${pending.length} in pending.json`
  );
}
