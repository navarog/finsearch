// The languages this site ships (README, "Languages"): the file of each
// language of public/i18n/languages.js, and its rulings file, held against
// the site's own cards, rulings and texts. Every file is a machine translation that nobody has
// read, made outside the repository; these tests do not judge a wording.
// They hold what the site relies on: that a file is what the browser can
// load, that it gives texts only where the site has one, that it says of
// every card text where the text came from, and that the list says of each
// language what its file is. Run with `npm run test:data`;
// e2e/languages.spec.mjs opens each language in a browser.
//
// This file is the site's own. test/languages.test.mjs, which is the same
// on every card search, holds the list against e2e/languages.site.mjs and
// the folder against the list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { languageCode } from "../src/i18n/i18n.mjs";
import { provenanceOf } from "../src/i18n/provenance.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const readJson = (path) => JSON.parse(read(path));
// A file of public/i18n as the browser's import() reads it: what it exports.
const load = async (path) => (await import(`data:text/javascript,${encodeURIComponent(read(path))}`)).default;

// ---- This site: its entries, and the texts of each that a language can
// replace (src/search/catalogue.js)

const ENTRIES = readJson("src/assets/cards.json");
// The site's rulings, by id (src/assets/rulings.json has them card by card).
const RULING_IDS = new Set(
  Object.values(readJson("src/assets/rulings.json"))
    .flat()
    .map((ruling) => ruling.id)
);
// The extra words the three fish of the ocean mat are found by, which no
// card holds (src/search/textSearch.mjs).
const FORAGE = /card\.group === "(\w+)" \? "([^"]*)"/.exec(read("src/search/textSearch.mjs"));
// `note` is what the card's note about its translation calls the text; the
// keywords are never shown, so the note never names them. A name is the
// species' usual name where the file has one, and stays English elsewhere.
const textsOf = (entry) =>
  [
    { key: "name", note: "name", name: true },
    { key: "ability", note: "ability" },
    { key: "description", note: "text" },
    { key: "keywords", note: null, english: entry.keywords ?? (entry.group === FORAGE[1] ? FORAGE[2] : "") },
  ].map((text) => ({ english: entry[text.key], ...text, kind: text.key }));
// The text a language's part for a card (`over`) gives for one of them.
const given = (over, text) => over?.[text.key];
// The one credit a text of this site has: a fish's name from Wikidata.
const CREDIT = { name: "Wikidata" };
// The texts of the interface that stay English on purpose, in every
// language: who the game belongs to, that the site is not official, and
// the line under the rulings, which says whose words they rest on.
const STAY_ENGLISH = [
  "Rulings are based on Stonemaier Games' public answers on stonemaiergames.com; follow the links for their exact words. Finsearch is a fan site, not an official Stonemaier Games product.",
  "This is not an official Stonemaier Games app and has no official connection to {game}",
  "This site is a fan-made card search for {game}. {game} and its card names, text and art belong to Stonemaier Games; see the <page>{game} page on stonemaiergames.com</page>.",
];
// The texts of the interface that no file has yet: each was written after
// the files were made, and is shown in English until they are made again
// (the files are not edited here). A file that has one fails the test below
// until the text is taken off this list.
const NOT_YET = [
  // The footer, on what is kept for a language (src/footer/Footer.jsx).
  "A language you choose is kept nowhere but in this browser, and the site sends it to no one else. Clearing this site's data in the browser removes what was kept.",
];

// ---- The list and the files

const list = await load("public/i18n/languages.js");
const files = new Map();
for (const entry of list) files.set(entry.code, await load(`public/i18n/${languageCode(entry.code)}.js`));
const byId = new Map(ENTRIES.map((entry) => [String(entry.id), entry]));
const has = (value) => typeof value === "string" && value.trim() !== "";

test("each language of the list has a file that is one default export and says which language it is", () => {
  assert.ok(list.length > 0, "the list has a language");
  for (const entry of list) {
    const text = read(`public/i18n/${entry.code}.js`);
    // One statement: `export default { … };` and nothing that runs.
    assert.match(text, /^export default \{\n[\s\S]*\n\};\n$/, entry.code);
    assert.equal(text.match(/^(export|import)\b/gm).length, 1, `${entry.code}: one export, no import`);
    assert.doesNotThrow(() => JSON.parse(text.replace(/^export default /, "").replace(/;\n$/, "")), `${entry.code}: data and no code`);
    const file = files.get(entry.code);
    // The entry's code but for case ("pt-BR" in pt-br.js), or that code with a script after it ("sr-Latn" in sr.js).
    assert.ok(
      file.language.toLowerCase() === entry.code || new RegExp(`^${entry.code}-[A-Z][a-z]{3}$`).test(file.language),
      `${entry.code}: its file says it is ${file.language}`
    );
    // Only what the README names.
    for (const key of Object.keys(file)) assert.ok(["language", "dir", "sentenceEnd", "texts", "symbols", "cards", "machine"].includes(key), `${entry.code}: ${key}`);
    // Its interface is a machine's translation: the footer says so only then.
    assert.equal(file.machine, true, `${entry.code}: machine`);
  }
});

test("every text of the interface in a file is one the site's code asks for, and a text with a count has the language's forms", () => {
  const asked = interfaceTexts();
  assert.deepEqual(asked.problems, []);
  const plain = new Set(asked.texts.filter((entry) => entry.kind !== "plural").map((entry) => entry.text));
  const counted = new Map(asked.texts.filter((entry) => entry.kind === "plural").map((entry) => [entry.text, entry.one]));
  const ones = new Set(counted.values());
  for (const [code, file] of files) {
    const forms = new Intl.PluralRules(file.language).resolvedOptions().pluralCategories;
    for (const [key, value] of Object.entries(file.texts)) {
      assert.ok(plain.has(key) || counted.has(key) || ones.has(key), `${code}: the site asks for no text "${key}"`);
      if (counted.has(key)) {
        assert.deepEqual(Object.keys(value).sort(), [...forms].sort(), `${code}: the forms of "${key}"`);
        for (const form of Object.values(value)) assert.ok(has(form), `${code}: a form of "${key}"`);
      } else assert.ok(has(value), `${code}: "${key}"`);
    }
    // What the site asks for and the file leaves out is shown in English:
    // the sentences that stay English on purpose and the ones no file has
    // yet, and no other.
    const left = [...plain, ...counted.keys(), ...ones].filter((key) => file.texts[key] === undefined);
    assert.deepEqual(left.sort(), [...STAY_ENGLISH, ...NOT_YET].sort(), `${code}: texts of the interface without a translation`);
    // A symbol is named by its picture's file.
    const icons = new Set(readdirSync(url("src/assets/icons")).map((name) => name.replace(/\.\w+$/, "")));
    for (const [name, word] of Object.entries(file.symbols)) assert.ok(icons.has(name) && has(word), `${code}: the symbol ${name}`);
  }
});

// No file holds a text of a printed edition: every ability, description and
// keyword a file gives is a machine's and is named in the card's `m`, and a
// name is never a machine's: it is the species' usual name as Wikidata held
// it, with the credit `c: { name: "Wikidata" }`. So every card with a text
// in a language has the ⓘ, its box names each of its texts, and no box says
// "The other texts on this card are from the printed edition." The day a
// printed edition's texts come into a file, those texts are in neither
// list, and this test changes with them.
test("every text a file gives a card is the site's card's and is named in the card's `m` or `c`: none is from a printed edition", () => {
  // What the site itself says a language can replace, and what the note
  // calls each text.
  const catalogue = read("src/search/catalogue.js");
  const [sample] = ENTRIES;
  assert.ok(catalogue.includes(`const TEXTS = ${JSON.stringify(textsOf(sample).map((text) => text.key)).replace(/,/g, ", ")};`), "src/search/catalogue.js names other texts");
  const kinds = Object.fromEntries(
    textsOf(sample)
      .filter((text) => text.note)
      .map((text) => [text.key, text.note])
  );
  assert.ok(catalogue.includes(`const NOTE_TEXTS = { ${Object.entries(kinds).map(([key, note]) => `${key}: "${note}"`).join(", ")} };`), "src/search/catalogue.js calls the texts otherwise");
  for (const [code, file] of files) {
    for (const [id, over] of Object.entries(file.cards)) {
      const entry = byId.get(id);
      assert.ok(entry, `${code}: the site has no entry ${id}`);
      const texts = textsOf(entry);
      const m = over.m ?? [];
      for (const key of Object.keys(over)) {
        if (key === "m" || key === "c") continue;
        const text = texts.find((one) => one.key === key);
        assert.ok(text && has(text.english), `${code}, ${id}: the site's entry has no text "${key}" to replace`);
        assert.ok(has(given(over, text)), `${code}, ${id}: "${key}" is no text`);
        // A name has the credit and is not in `m`; every other text is in `m`.
        if (text.name) assert.deepEqual([over.c, m.includes(key)], [CREDIT, false], `${code}, ${id}: a name without the credit, or a machine's`);
        else assert.ok(m.includes(key), `${code}, ${id}: "${key}" is not in \`m\``);
      }
      // And nothing is named that the file does not give.
      for (const key of m) assert.ok(texts.some((text) => text.key === key && !text.name && has(given(over, text))), `${code}, ${id}: \`m\` names "${key}"`);
      assert.equal(new Set(m).size, m.length, `${code}, ${id}: \`m\` names a text twice`);
      // A credit is { name: "Wikidata" } and nothing else, beside a name.
      if ("c" in over) assert.deepEqual([over.c, has(over.name)], [CREDIT, true], `${code}, ${id}: a credit`);
      // As the site reads it (src/i18n/provenance.mjs): every text the
      // note can name is named, and none is left for the printed edition.
      const { named, printed } = provenanceOf(over, kinds);
      assert.equal(printed, false, `${code}, ${id}: a text that the note would call the printed edition's`);
      const shown = texts.filter((text) => text.note && has(given(over, text)));
      assert.deepEqual(
        named.map((row) => [row.key, row.from]),
        shown.map((text) => [text.key, text.name ? "wikidata" : "machine"]),
        `${code}, ${id}`
      );
    }
  }
});

test("an entry of the list offers its language in a sentence of its own, and names no printed edition and no reader", () => {
  for (const entry of list) {
    for (const key of Object.keys(entry)) assert.ok(["code", "name", "english", "rulings", "state", "offer", "dir"].includes(key), `${entry.code}: ${key}`);
    for (const key of ["name", "english", "offer"]) assert.ok(has(entry[key]), `${entry.code}: ${key}`);
    // The sentence is whole: no value is left to be put in.
    assert.doesNotMatch(entry.offer, /[{}]/, entry.code);
    // Nobody has read a file and none holds a printed text, so no language
    // is shown by itself: `edition` and `read` are facts for the owner to set.
    assert.equal("edition" in entry || "read" in entry, false, `${entry.code}: edition or read`);
    // It says `rulings: true` exactly where the rulings file is.
    assert.equal(entry.rulings, existsSync(url(`public/i18n/${entry.code}.rulings.js`)), `${entry.code}: rulings`);
  }
});

test("a language's rulings file is one default export and gives a text to rulings of the site, and to nothing else", async () => {
  for (const entry of list.filter((one) => one.rulings)) {
    const path = `public/i18n/${entry.code}.rulings.js`;
    const text = read(path);
    assert.match(text, /^export default \{\n[\s\S]*\n\};\n$/, path);
    assert.equal(text.match(/^(export|import)\b/gm).length, 1, `${path}: one export, no import`);
    assert.doesNotThrow(() => JSON.parse(text.replace(/^export default /, "").replace(/;\n$/, "")), `${path}: data and no code`);
    const rulings = await load(path);
    assert.ok(Object.keys(rulings).length > 0, `${path}: no ruling`);
    for (const [id, ruling] of Object.entries(rulings)) {
      assert.ok(RULING_IDS.has(id), `${path}: the site has no ruling ${id}`);
      assert.ok(has(ruling), `${path}: ${id} is no text`);
    }
  }
});

// ---- The state, by count

// A language ships while at most 2 in 100 of the card texts that have a
// word are left in English by its file; over that it is listed: in the
// picker with the tag "partly translated", and neither shown nor offered to
// a browser that asks for it. Each English text counts once, however many
// cards have it. A name does not count (a name is never translated: it is
// the species' usual name or stays English), and neither does a text of
// symbols only, which has no word to translate.
const LIMIT = 2;
const hasAWord = (english) => /\p{L}/u.test(String(english).replace(/\[[^[\]]{1,30}\]/g, " "));
function countOf(file) {
  const worded = new Map();
  for (const entry of ENTRIES)
    for (const text of textsOf(entry)) {
      if (text.name || !has(text.english) || !hasAWord(text.english)) continue;
      const id = `${text.kind}\n${text.english}`;
      worded.set(id, (worded.get(id) ?? true) && has(given(file.cards[entry.id], text)));
    }
  return { worded: worded.size, english: [...worded.values()].filter((inFile) => !inFile).length };
}
const stateOf = ({ worded, english }) => (100 * english > LIMIT * worded ? "listed" : "shipped");

test("a language is shipped while at most 2 in 100 of its card texts are left in English, and listed over that", () => {
  assert.deepEqual([stateOf({ worded: 100, english: 2 }), stateOf({ worded: 100, english: 3 }), stateOf({ worded: 284, english: 5 }), stateOf({ worded: 284, english: 6 })], ["shipped", "listed", "shipped", "listed"]);
  for (const entry of list) {
    const count = countOf(files.get(entry.code));
    assert.equal(entry.state, stateOf(count), `${entry.code}: ${count.english} of ${count.worded} card texts are left in English`);
  }
  // Two languages of this site are listed, each for the abilities its file
  // leaves in English.
  assert.deepEqual(list.filter((entry) => entry.state === "listed").map((entry) => entry.code), ["de", "fi"]);
  // The count itself: the same file with the abilities of every tenth
  // entry taken out is over the line.
  const first = list.find((entry) => entry.state === "shipped");
  const cardsLeft = Object.fromEntries(Object.entries(files.get(first.code).cards).map(([id, over], index) => [id, index % 10 ? over : { ...over, ability: undefined }]));
  const thinned = countOf({ cards: cardsLeft });
  assert.ok(thinned.english > countOf(files.get(first.code)).english + 5);
  assert.equal(stateOf(thinned), "listed");
});

// ---- What the README and NOTICE say of them

// A language's file holds the publisher's card texts in translation, which
// the MIT licence does not cover: NOTICE and the README's licence section
// name each file with the game's content, say what the rulings files are,
// and say where a fish's name with the credit "Wikidata" is from and under
// which terms.
test("NOTICE and the README's licence section name each language's file with the game's content, and say whose a name from Wikidata is", () => {
  const notice = read("NOTICE");
  const section = read("README.md").split(/^## Licence and credits$/m)[1] ?? "";
  for (const [where, text] of [
    ["NOTICE", notice],
    ["README", section],
  ]) {
    // "the language files in public/i18n/ (cs.js, da.js, … and sv.js)"
    const named = /language files in `?public\/i18n\/`? \(([^)]*)\)/.exec(text)?.[1].split(/, | and /) ?? [];
    assert.deepEqual(named, list.map((entry) => `${entry.code}.js`), where);
    assert.match(text, /machine translation that no person has read/, where);
    assert.ok(list.every((entry) => entry.rulings) && /its rulings file \(`?public\/i18n\/cs\.rulings\.js`? and so on, one for each language\)/.test(text), `${where}: the rulings files`);
    assert.match(text, /as (\[Wikidata\]\([^)]*\)|Wikidata) held it on 5 December 2026/, where);
    assert.match(text, /CC0 1\.0/, where);
  }
  // The credit is on a card of some language, or the sentence has no business here.
  assert.ok([...files.values()].some((file) => Object.values(file.cards).some((over) => "c" in over)));
});

test("the README's table of languages says of each what the list, the count and the file say", () => {
  const rows = [...read("README.md").matchAll(/^\| ([^|]+) \| ([^|]+) \| `([\w-]+)` \| (shipped|listed) \| (\d+) of (\d+) \| (\d+) \|$/gm)].map(([, name, english, code, state, left, worded, credited]) => ({
    name,
    english,
    code,
    state,
    count: { worded: Number(worded), english: Number(left) },
    credited: Number(credited),
  }));
  assert.deepEqual(
    rows,
    list.map((entry) => ({
      name: entry.name,
      english: entry.english,
      code: entry.code,
      state: entry.state,
      count: countOf(files.get(entry.code)),
      // The fish whose name is the species' usual one, from Wikidata.
      credited: Object.values(files.get(entry.code).cards).filter((over) => "c" in over).length,
    }))
  );
});
