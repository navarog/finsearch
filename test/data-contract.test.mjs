// Data-contract tests for src/assets/cards.json. Run with "npm run test:data".
//
// The schema below is taken from the code that reads the cards:
// src/card/Card.jsx and src/search/Search.jsx. A card that breaks it either
// crashes the page (a missing icon or silhouette file throws inside React and
// the whole list goes blank) or silently disappears from the list (an unknown
// group or expansion is filtered out).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = join(ROOT, "src/assets");
const ICONS = join(ASSETS, "icons");
const SNAPSHOT = join(ROOT, "test/fixtures/card-ids.json");

const cards = JSON.parse(readFileSync(join(ASSETS, "cards.json"), "utf8"));
const iconNames = new Set(
  readdirSync(ICONS).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4))
);

const GROUPS = ["main", "starter", "forage"]; // Search.jsx group filter
// Forage fish are printed on the ocean mat, not on cards. Card.jsx gives them
// a panel instead of cost, points, ability and silhouette (getForagePanel).
const isForage = (c) => c.group === "forage";
const DIVE_SITES = ["left", "middle", "right"]; // DIVE_SITE_NAMES in Card.jsx
const EXPANSIONS = ["base", "sr"]; // Search.jsx expansion filter
const ABILITY_TYPES = ["WhenPlayed", "IfActivated", "GameEnd"]; // getAbility labels
const BANDS = [null, "blue", "green", "purple"]; // backgrounds/<band>.webp, null = base.webp
const CORAL_TYPES = ["any", "blue", "green", "purple"]; // coralCost "<type>:<count>" -> <Type>Coral.svg
const TAGS = ["Predator", "Bioluminescent", "Camouflage", "Electric", "Venomous"]; // getNameIcons
const COSTS = ["cardCost", "eggCost", "youngCost", "consuming", "schoolFishCost"]; // getCostIcons
const ZONES = ["sunlight", "twilight", "midnight"]; // getZoneIcons

// Known data defects: [card id, check name, why]. Each entry silences one
// failure. Fix the card, then delete its entry.
const KNOWN_DEFECTS = [
  [
    51,
    "zone values",
    "Giant Hawkfish has sunlight 4; every other card uses 0 or 1. It renders " +
      "the same (any truthy value shows the sun), but the value looks like a typo.",
  ],
];

const label = (c) => c.name;
const isKnown = (card, check) =>
  KNOWN_DEFECTS.some(([id, name]) => id === card.id && name === check);

/** Runs `fn(card)` on every card; collects all failures into one message. */
function eachCard(check, fn, filter = () => true) {
  const failures = [];
  for (const card of cards.filter(filter)) {
    const problems = [fn(card)].flat().filter(Boolean);
    if (isKnown(card, check)) {
      // A fixed card must not keep its exception, or the next defect would hide behind it.
      if (!problems.length) failures.push(`id ${card.id}: fixed, delete its KNOWN_DEFECTS entry`);
      continue;
    }
    for (const p of problems) failures.push(`id ${card.id} "${label(card)}": ${p}`);
  }
  assert.deepEqual(failures, [], `${check}:\n  ${failures.join("\n  ")}\n`);
}

const isInt = (v) => Number.isInteger(v);
// Array(n) throws for fractions and negatives, so counts must be whole numbers.
const nullOrCount = (v) => v === null || (isInt(v) && v >= 0);
const nonEmpty = (v) => typeof v === "string" && v.trim() !== "";

/** Icon names in card text, as processAbilityText reads them. */
function textIcons(text) {
  return [...String(text).matchAll(/\[(.*?)\]/g)].map((m) => m[1]);
}

/** Icons Card.jsx draws for a card outside its text (tags, costs, zones, length, coral cost). */
function renderedIcons(c) {
  const costIcons = { cardCost: "DrawCard", eggCost: "FishEgg", youngCost: "YoungFish", consuming: "ConsumeFish", schoolFishCost: "SchoolFish" };
  const zoneIcons = { sunlight: "Sun", twilight: "Dusk", midnight: "Night" };
  const icons = [
    ...TAGS.filter((f) => c[f]),
    ...(isForage(c) ? [] : COSTS.filter((f) => c[f]).map((f) => costIcons[f])),
    ...ZONES.filter((z) => c[z]).map((z) => (z === "midnight" && c[z] === 2 ? "PlayFishBottomRow" : zoneIcons[z])),
    `FishLength${c.length < 50 ? "Small" : c.length < 150 ? "Medium" : "Large"}`,
  ];
  if (!isForage(c) && !COSTS.some((f) => c[f])) icons.push("NoCost");
  if (c.coralCost) {
    const type = c.coralCost.split(":")[0];
    icons.push(type.charAt(0).toUpperCase() + type.slice(1) + "Coral");
  }
  return icons;
}

/** ALLOWED_EMOJIS in EmojiTextField.jsx: the icon buttons in the search filter. */
function filterIcons() {
  const source = readFileSync(join(ROOT, "src/search/EmojiTextField.jsx"), "utf8");
  const list = /ALLOWED_EMOJIS\s*=\s*\[([^\]]*)\]/.exec(source);
  assert.ok(list, "ALLOWED_EMOJIS not found in EmojiTextField.jsx");
  return [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

test("cards.json is a non-empty array", () => {
  assert.ok(Array.isArray(cards) && cards.length > 0);
});

test("every entry has the fields Card.jsx and Search.jsx read", () => {
  eachCard("fish fields", (c) => [
    !(isInt(c.id) && c.id > 0) && `id must be a positive integer, got ${JSON.stringify(c.id)}`,
    !nonEmpty(c.name) && "name must be a non-empty string",
    !nonEmpty(c.latin) && "latin must be a non-empty string",
    !nonEmpty(c.description) && "description must be a non-empty string",
    !GROUPS.includes(c.group) && `group must be one of ${GROUPS}, got ${JSON.stringify(c.group)}`,
    !EXPANSIONS.includes(c.expansion) &&
      `expansion must be one of ${EXPANSIONS}, got ${JSON.stringify(c.expansion)}`,
    !(typeof c.length === "number" && c.length > 0) && `length must be a number > 0, got ${c.length}`,
    !BANDS.includes(c.band) && `band must be one of ${BANDS}, got ${JSON.stringify(c.band)}`,
    ...TAGS.map((f) => !nullOrCount(c[f]) && `${f} must be null or a whole number >= 0, got ${c[f]}`),
    ...COSTS.map((f) => !nullOrCount(c[f]) && `${f} must be null or a whole number >= 0, got ${c[f]}`),
    !ZONES.some((z) => c[z]) && "a fish must live in at least one zone",
    c.coralCost !== null && !coralCostOk(c.coralCost) &&
      `coralCost must be null or "<${CORAL_TYPES.join("|")}>:<count>", got ${JSON.stringify(c.coralCost)}`,
  ]);
});

test("every card (not forage fish) has an ability and points", () => {
  eachCard(
    "card fields",
    (c) => [
      !ABILITY_TYPES.includes(c.abilityType) &&
        `abilityType must be one of ${ABILITY_TYPES}, got ${JSON.stringify(c.abilityType)}`,
      !nonEmpty(c.ability) && "ability must be a non-empty string",
      !(isInt(c.points) && c.points >= 0) && `points must be a whole number >= 0, got ${c.points}`,
    ],
    (c) => !isForage(c)
  );
});

test("forage fish have the fields getForagePanel reads", () => {
  eachCard(
    "forage fields",
    (c) => [
      !DIVE_SITES.includes(c.diveSite) && `diveSite must be one of ${DIVE_SITES}, got ${JSON.stringify(c.diveSite)}`,
      ![undefined, null, "egg"].includes(c.startingToken) &&
        `startingToken must be null or "egg", got ${JSON.stringify(c.startingToken)}`,
    ],
    isForage
  );
});

test("zones are flags", () => {
  // Card.jsx only asks whether a zone is set; midnight 2 means "play in the
  // bottom row" and shows PlayFishBottomRow instead of Night.
  eachCard("zone values", (c) => [
    ![null, 0, 1].includes(c.sunlight) && `sunlight must be null, 0 or 1, got ${c.sunlight}`,
    ![null, 0, 1].includes(c.twilight) && `twilight must be null, 0 or 1, got ${c.twilight}`,
    ![null, 0, 1, 2].includes(c.midnight) && `midnight must be null, 0, 1 or 2, got ${c.midnight}`,
  ]);
});

function coralCostOk(value) {
  const m = /^([a-z]+):(\d+)$/.exec(String(value));
  return !!m && CORAL_TYPES.includes(m[1]) && Number(m[2]) > 0;
}

test("ids are unique, and so are names", () => {
  const seen = new Map();
  const dupes = [];
  for (const c of cards) {
    for (const key of [`id ${c.id}`, `name ${c.name}`]) {
      if (seen.has(key)) dupes.push(`${key}: "${seen.get(key)}" and "${label(c)}"`);
      seen.set(key, label(c));
    }
  }
  assert.deepEqual(dupes, [], `duplicates:\n  ${dupes.join("\n  ")}`);
});

test("ids are stable: no existing id changes meaning or disappears", () => {
  const current = Object.fromEntries(
    [...cards].sort((a, b) => a.id - b.id).map((c) => [String(c.id), label(c)])
  );
  if (process.env.UPDATE_CARD_IDS) {
    writeFileSync(SNAPSHOT, JSON.stringify(current, null, 2) + "\n");
    return;
  }
  const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  const changed = Object.entries(snapshot)
    .filter(([id, name]) => current[id] !== name)
    .map(([id, name]) =>
      current[id] === undefined ? `id ${id} "${name}" is gone` : `id ${id} was "${name}", now "${current[id]}"`
    );
  assert.deepEqual(
    changed,
    [],
    `Card ids changed meaning:\n  ${changed.join("\n  ")}\n\n` +
      "An id should keep pointing at the same card: the silhouette file is named after it\n" +
      "(src/assets/silhouettes/<id>.webp), and data fixes must not swap cards by accident.\n" +
      "Adding cards is fine. If a change above is intended (for example a corrected card\n" +
      "name), update the snapshot and commit it:\n\n" +
      "  UPDATE_CARD_IDS=1 npm run test:data\n" +
      `  git add ${relative(ROOT, SNAPSHOT)}\n`
  );
});

test("every [Icon] token in card text has an icon file", () => {
  // processAbilityText draws "N [Wave]" itself with Wave.svg; that file exists,
  // so [Wave] needs no special case here.
  eachCard("text icons", (c) =>
    textIcons(c.ability)
      .filter((name) => !/^[\w-]+$/.test(name) || !iconNames.has(name))
      .map((name) => `[${name}] has no src/assets/icons/${name}.svg`)
  );
});

test("card text has balanced [icon] markers", () => {
  eachCard(
    "markers",
    (c) => (c.ability.match(/\[/g) || []).length !== (c.ability.match(/\]/g) || []).length && "unbalanced [ ]",
    (c) => c.ability !== null
  );
});

test("every tag, cost, zone and coral cost has an icon file", () => {
  eachCard("rendered icons", (c) =>
    renderedIcons(c).filter((n) => !iconNames.has(n)).map((n) => `needs src/assets/icons/${n}.svg`)
  );
});

test("every icon in the search filter row has a file", () => {
  // EmojiButton loads each one by name.
  assert.deepEqual(filterIcons().filter((n) => !iconNames.has(n)), []);
});

test("every card has its silhouette and background", () => {
  eachCard("card art", (c) => [
    // Forage fish show no silhouette.
    !isForage(c) && !existsSync(join(ASSETS, "silhouettes", `${c.id}.webp`)) &&
      `no src/assets/silhouettes/${c.id}.webp`,
    !existsSync(join(ASSETS, "backgrounds", `${c.band || "base"}.webp`)) &&
      `no src/assets/backgrounds/${c.band || "base"}.webp`,
    ["IfActivated", "GameEnd"].includes(c.abilityType) &&
      !existsSync(join(ASSETS, "backgrounds", `${c.abilityType}.png`)) &&
      `no src/assets/backgrounds/${c.abilityType}.png`,
  ]);
});

// Files nothing refers to. Listed here so that new orphans fail the test.
const KNOWN_ORPHANS = {
  // Card.jsx loads the .png versions of these two ability backgrounds, so the
  // .webp copies made by scripts/webp.sh are never shown. (Pointing Card.jsx
  // at the .webp files would be the fix.)
  "src/assets/backgrounds/GameEnd.webp": "Card.jsx uses GameEnd.png",
  "src/assets/backgrounds/IfActivated.webp": "Card.jsx uses IfActivated.png",
  // No card and no filter button uses this icon (CLAUDE.md: "Not used in
  // the data"). Delete the file, or this entry once something uses it.
  "src/assets/icons/TuckedCardSolo.svg": "unused icon",
};

test("every image and font in src/assets is used", () => {
  // A file counts as used when the source code names it, when card data
  // (text, tags, costs, zones) or the filter row refers to it by name, or when it is the PNG/JPG original of a used WebP
  // file (scripts/webp.sh makes the WebP copies; the app loads the WebP).
  const source = listFiles(join(ROOT, "src"))
    .filter((f) => /\.(jsx?|css|scss)$/.test(f))
    .map((f) => readFileSync(f, "utf8").replace(/\\/g, ""))
    .join("\n");
  const dataIcons = new Set([
    ...cards.flatMap((c) => textIcons(c.ability)),
    ...cards.flatMap(renderedIcons),
    ...filterIcons(),
  ]);
  const used = (rel) => {
    const name = rel.split("/").pop();
    if (source.includes(name)) return true;
    if (rel.startsWith("src/assets/icons/")) return dataIcons.has(name.replace(/\.svg$/, ""));
    if (rel.startsWith("src/assets/silhouettes/")) {
      return cards.some((c) => name === `${c.id}.webp` || name === `${c.id}.png`);
    }
    if (rel.startsWith("src/assets/backgrounds/")) {
      // getAbility loads backgrounds/<abilityType>.png for these two types.
      if (["IfActivated.png", "GameEnd.png"].includes(name)) {
        return cards.some((c) => `${c.abilityType}.png` === name);
      }
      const stem = name.replace(/\.(webp|png|jpg)$/, "");
      if (name.endsWith(".webp")) return BANDS.some((b) => (b || "base") === stem);
      return existsSync(join(ASSETS, "backgrounds", `${stem}.webp`)) && used(rel.replace(/\.(png|jpg)$/, ".webp"));
    }
    return false;
  };
  const orphans = listFiles(ASSETS)
    .map((f) => relative(ROOT, f).split("\\").join("/"))
    .filter((rel) => !rel.endsWith(".json") && !used(rel) && !(rel in KNOWN_ORPHANS));
  assert.deepEqual(orphans, [], `files nothing refers to:\n  ${orphans.join("\n  ")}`);
});

test("card counts match the publisher's component lists", () => {
  // Sources (Stonemaier Games, read 2026-12-03):
  //   Finspan rulebook (FS_Rulebook_r19.pdf, from the rules downloads linked at
  //   https://stonemaiergames.com/games/finspan/rules-faq/), components on page 1:
  //     "125 fish cards", "10 starter fish cards"
  //   https://stonemaiergames.com/games/finspan/sharks-reefs-expansion/
  //     "75 fish cards plus 5 starter fish cards"
  const count = (expansion, group) =>
    cards.filter((c) => c.expansion === expansion && c.group === group).length;
  assert.deepEqual(
    {
      "base fish": count("base", "main"),
      "base starter fish": count("base", "starter"),
      "S&R fish": count("sr", "main"),
      "S&R starter fish": count("sr", "starter"),
    },
    { "base fish": 125, "base starter fish": 10, "S&R fish": 75, "S&R starter fish": 5 }
  );
});

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]
  );
}
