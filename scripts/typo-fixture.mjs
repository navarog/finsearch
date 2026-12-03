#!/usr/bin/env node
// Writes test/fixtures/typo-search.json: misspelt names, each with the entry it
// was meant to find, and control queries whose results must not change. Read by
// test/typo-search.test.mjs. The same file in wyrmsearch, finsearch and
// expeditions; the site is told by the "name" in package.json.
//
// The rules follow wingsearch's scripts/search/typo-fixture.mjs: one letter
// dropped, one doubled, two swapped, a neighbouring key, a wrong vowel, a
// missing space or hyphen, and a spelling by ear. Every named entry of the site
// is misspelt, not a sample. Deterministic: the same data gives the same file,
// byte for byte.
//
//   node scripts/typo-fixture.mjs           # rewrite the fixture
//   node scripts/typo-fixture.mjs --check   # exit 1 if it is out of date

import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const out = new URL("test/fixtures/typo-search.json", root);
const site = readJson("package.json").name;

// Every entry the site lists that has a name, as the site's own files hold them.
const SOURCES = {
  wyrmsearch: ["src/assets/cards.json", "src/assets/tiles.json"],
  finsearch: ["src/assets/cards.json"],
  expeditions: ["src/assets/cards.json", "src/assets/mechs.json"],
};

// Queries that work today and must keep returning exactly what they return
// today, and queries that find nothing today and should not start showing an
// entry: words from the card text, partial words as typed one key at a time,
// numbers, and words no card has. test/fixtures/typo-controls.json records what
// each returned before the name suggestions existed.
const NONSENSE = ["pizza", "tractor", "keyboard", "xylophone", "qwerty", "asdf", "zzz", "xyz", "lorem ipsum",
  "blorp", "submarine", "telephone", "bicycle", "chocolate", "umbrella", "monday", "quantum", "spreadsheet",
  "volcano", "jazz", "vampire", "robot", "dinosaur", "galaxy", "pyjamas", "q", "zx", "mmmm", "?", "!!", "..."];
const NUMBERS = ["0", "1", "2", "3", "4", "5", "7", "10", "12", "20", "25", "42", "100", "125", "1000", "2024", "9999"];
const CONTROLS = {
  wyrmsearch: {
    text: ["cache", "egg", "eggs", "tuck", "excavate", "coin", "gold", "meat", "milk", "crystal", "hatchling",
      "fledgling", "adventurer", "guild", "objective", "cave", "dragon", "player mat", "end game", "when played",
      "once per round", "discard", "draw", "entice", "shy", "playful", "helpful", "aggressive", "crimson cavern",
      "golden grotto", "amethyst abyss", "vp", "mothdragon", "lindworm", "grazer", "feydragon", "seafarers",
      "dragons that eat meat", "steal"],
    partial: ["ca", "cac", "exc", "exca", "drag", "moth", "lind", "gra", "fey", "hat", "eg", "gui", "obj"],
  },
  finsearch: {
    text: ["consume", "egg", "eggs", "young", "school", "predator", "bioluminescent", "camouflage", "electric",
      "venomous", "coral", "dive site", "sunlight", "twilight", "midnight", "game end", "when played", "draw",
      "discard", "tuck", "forage", "mat", "shark", "eel", "anglerfish", "ray", "goby", "melanocetus", "reef",
      "all players", "fish that glow", "whale"],
    partial: ["sh", "sha", "ang", "angl", "bio", "cor", "twi", "pred", "cam", "ele"],
  },
  expeditions: {
    text: ["vanquish", "solve", "meld", "upgrade", "power", "guile", "worker", "meteorite", "quest", "item",
      "mech", "corruption", "companion", "character", "coin", "card", "gain", "location", "benefit", "trade",
      "explore", "heal", "tatanka", "akiko", "scythe", "mindstone", "cards in hand", "dragon", "bear"],
    partial: ["va", "van", "sol", "mel", "met", "que", "upg", "cor", "tat", "aki"],
  },
};

// mulberry32: a small seeded generator, so the typos are reproducible.
const rng = ((seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
})(20261203);
const pick = (list) => list[Math.floor(rng() * list.length)];

// QWERTY neighbours, as in wingsearch.
const KEYBOARD = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const neighbours = (letter) => {
  const row = KEYBOARD.findIndex((r) => r.includes(letter));
  if (row < 0) return [];
  const col = KEYBOARD[row].indexOf(letter);
  return [
    KEYBOARD[row][col - 1], KEYBOARD[row][col + 1],
    KEYBOARD[row - 1]?.[col], KEYBOARD[row - 1]?.[col + 1],
    KEYBOARD[row + 1]?.[col], KEYBOARD[row + 1]?.[col - 1],
  ].filter(Boolean);
};
const VOWELS = "aeiou";

// Spelling-by-ear slips. The first that occurs in the name is used.
const PHONETIC = [
  ["ph", "f"], ["ck", "k"], ["ee", "ea"], ["ea", "ee"], ["oo", "u"], ["ou", "ow"], ["ow", "ou"],
  ["ie", "ei"], ["ei", "ie"], ["y", "i"], ["c", "k"], ["k", "c"], ["s", "z"], ["z", "s"],
  ["w", "v"], ["v", "w"], ["qu", "kw"], ["x", "ks"], ["th", "t"], ["sh", "sch"], ["sch", "sh"],
];

const isLetter = (ch) => /\p{L}/u.test(ch || "");
const letterPositions = (text) => [...text].map((ch, i) => (isLetter(ch) ? i : -1)).filter((i) => i >= 0);

const RULES = {
  drop: (text) => {
    const chars = [...text];
    const i = pick(letterPositions(text));
    return chars.slice(0, i).concat(chars.slice(i + 1)).join("");
  },
  double: (text) => {
    const chars = [...text];
    const i = pick(letterPositions(text));
    return chars.slice(0, i + 1).concat(chars.slice(i)).join("");
  },
  swap: (text) => {
    const chars = [...text];
    const pairs = letterPositions(text).filter((i) => isLetter(chars[i + 1]) && chars[i] !== chars[i + 1]);
    if (!pairs.length) return null;
    const i = pick(pairs);
    [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
    return chars.join("");
  },
  neighbourKey: (text) => {
    const chars = [...text];
    const options = letterPositions(text).filter((i) => neighbours(chars[i]).length);
    if (!options.length) return null;
    const i = pick(options);
    chars[i] = pick(neighbours(chars[i]));
    return chars.join("");
  },
  wrongVowel: (text) => {
    const chars = [...text];
    const options = letterPositions(text).filter((i) => VOWELS.includes(chars[i]));
    if (!options.length) return null;
    const i = pick(options);
    chars[i] = pick([...VOWELS].filter((v) => v !== chars[i]));
    return chars.join("");
  },
  missingSeparator: (text) => {
    const chars = [...text];
    const options = chars.map((ch, i) => (/[\s-]/.test(ch) ? i : -1)).filter((i) => i > 0);
    if (!options.length) return null;
    const i = pick(options);
    return chars.slice(0, i).concat(chars.slice(i + 1)).join("");
  },
  phonetic: (text) => {
    const slip = PHONETIC.find(([from]) => text.includes(from));
    if (!slip) return null;
    const at = [];
    for (let i = text.indexOf(slip[0]); i >= 0; i = text.indexOf(slip[0], i + 1)) at.push(i);
    const i = pick(at);
    return text.slice(0, i) + slip[1] + text.slice(i + slip[0].length);
  },
};

const entries = SOURCES[site].flatMap((path) => readJson(path)).filter((entry) => entry.name);
const typos = [];
for (const entry of entries) {
  // As a player would type it: no icon brackets or quote marks, lower case.
  const full = entry.name.replace(/[[\]"“”]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const words = full.split(/[\s-]+/).filter(Boolean);
  // A player types the word they remember more often than the whole name, so
  // half of the typos of a name of several words are made in its longest word.
  const longest = [...words].sort((a, b) => [...b].length - [...a].length)[0];
  for (const [rule, apply] of Object.entries(RULES)) {
    const base = rule === "missingSeparator" || words.length === 1 || rng() < 0.5 ? full : longest;
    const query = apply(base);
    if (!query || query === base) continue;
    typos.push({ query, id: entry.id, name: entry.name, rule });
  }
}

const controls = [
  ...CONTROLS[site].text.map((query) => ({ query, kind: "text" })),
  ...CONTROLS[site].partial.map((query) => ({ query, kind: "partial" })),
  ...NUMBERS.map((query) => ({ query, kind: "number" })),
  ...NONSENSE.map((query) => ({ query, kind: "nonsense" })),
];

const fixture =
  "{\n" +
  ` "note": "Generated by scripts/typo-fixture.mjs. Do not edit by hand.",\n` +
  ` "typos": [\n${typos.map((t) => "  " + JSON.stringify(t)).join(",\n")}\n ],\n` +
  ` "controls": [\n${controls.map((c) => "  " + JSON.stringify(c)).join(",\n")}\n ]\n` +
  "}\n";

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(out, "utf8");
  } catch {
    // missing counts as out of date
  }
  if (current !== fixture) {
    console.error("test/fixtures/typo-search.json is out of date; run node scripts/typo-fixture.mjs");
    process.exit(1);
  }
} else {
  writeFileSync(out, fixture);
}
console.log(`${site}: ${typos.length} typos of ${entries.length} names, ${controls.length} controls`);
