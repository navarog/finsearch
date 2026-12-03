// Every [Token] in the card data is drawn with src/assets/icons/<Token>.svg
// (see processAbilityText in src/card/Card.jsx). A token without a matching
// file breaks the card at runtime, so check them all here.
//
// The file names do not always match the game terms. For example [Discard]
// draws the fish skeleton ("gain a card from your discard pile") and
// [ConsumeFish] draws the torn card ("consume"). See CLAUDE.md.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const cards = JSON.parse(readFileSync(new URL("src/assets/cards.json", root), "utf8"));
const icons = new Set(
  readdirSync(new URL("src/assets/icons/", root))
    .filter((f) => f.endsWith(".svg"))
    .map((f) => f.slice(0, -".svg".length))
);

test("every [Token] in the card data has an icon file", () => {
  const missing = [];
  let tokens = 0;
  for (const card of cards) {
    for (const [field, value] of Object.entries(card)) {
      if (typeof value !== "string") continue;
      for (const [, token] of value.matchAll(/\[([^\[\]]+)\]/g)) {
        tokens++;
        if (!icons.has(token)) missing.push(`id ${card.id} ${card.name}, ${field}: [${token}]`);
      }
    }
  }
  assert.ok(tokens > 0, "no [Token] found in the card data");
  assert.deepEqual(missing, [], `tokens without src/assets/icons/<Token>.svg:\n${missing.join("\n")}`);
});
