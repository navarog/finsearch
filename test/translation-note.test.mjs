// The note about a card's translation and the form for a better one
// (src/i18n/provenance.mjs, correction.mjs, TranslationNote.jsx,
// Correction.jsx; README, "Languages"): what a language's file says of
// where a text came from, what the note names, the address of the form,
// the form itself, and that the address is never an element's. Run with
// `npm run test:data`; e2e/translation-note.spec.mjs tries the note in a
// browser.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { WIKIDATA, leftInEnglish, lookupFor, machineIn, noteOf, notesIn, provenanceOf, textMarks, withNote } from "../src/i18n/provenance.mjs";
import { FORM, LIMIT, issueAddress } from "../src/i18n/correction.mjs";
import { translator } from "../src/i18n/i18n.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const readJson = (path) => JSON.parse(read(path));
const site = readJson("package.json").name;
const repository = readJson("src/footer/sites.json").find((entry) => entry.id === site).source;

// ---- Where a text came from

const KINDS = { name: "name", ability: "ability", note: "text" };

test("a text is a machine's, from Wikidata, players' wording, or the printed edition's when nothing is said of it", () => {
  const over = { name: "Name", ability: "Fähigkeit", note: "Hinweis", m: ["ability"], c: { name: WIKIDATA } };
  assert.deepEqual(provenanceOf(over, KINDS), {
    named: [
      { key: "name", kind: "name", from: "wikidata", credit: "Wikidata" },
      { key: "ability", kind: "ability", from: "machine", credit: null },
    ],
    printed: true,
  });
  // Players' wording carries the name it is credited to; a credit wins over the machine's list.
  assert.deepEqual(provenanceOf({ ability: "x", m: ["ability"], c: { ability: " Tuesday table " } }, KINDS).named, [
    { key: "ability", kind: "ability", from: "players", credit: "Tuesday table" },
  ]);
  // Printed throughout: nothing is named.
  assert.deepEqual(provenanceOf({ name: "Name", ability: "Fähigkeit" }, KINDS), { named: [], printed: true });
  // A machine's throughout: nothing is printed.
  assert.deepEqual(provenanceOf({ name: "Name", m: ["name"] }, KINDS).printed, false);
});

test("only a text the language gives is named, in the site's order, and a file that says nonsense names nothing", () => {
  // The file lists a text it does not give: shown in English, not the note's business.
  assert.deepEqual(provenanceOf({ name: "Name", m: ["name", "ability", "colour"] }, KINDS).named.map((row) => row.key), ["name"]);
  assert.deepEqual(provenanceOf({ note: "c", ability: "b", name: "a", m: ["note", "name", "ability"] }, KINDS).named.map((row) => row.key), ["name", "ability", "note"]);
  // A text that another key of the file holds as well (a card printed twice).
  const also = { ability: ["printings"] };
  assert.deepEqual(provenanceOf({ printings: [{ ability: "x" }], m: ["ability"] }, KINDS, also).named.map((row) => row.key), ["ability"]);
  assert.deepEqual(provenanceOf({ printings: [{ ability: "x" }], m: ["ability"] }, KINDS).named, []);
  for (const junk of [null, undefined, "text", 5, [], { m: "name", name: "a" }, { c: ["name"], name: "a" }, { c: { name: 5 }, name: "a" }, { c: { name: " " }, name: "a" }])
    assert.deepEqual(provenanceOf(junk, KINDS).named, [], JSON.stringify(junk));
  // A name every object has is no text of a card.
  assert.deepEqual(provenanceOf({ name: "a", c: { constructor: "x" } }, { ...KINDS, constructor: "text" }).named, []);
});

// ---- What the page is told

const english = { id: 7, name: "Moth", ability: "Draw a card.", cost: 2 };
const lay = (over) => ({ ...english, ...(typeof over?.name === "string" && { name: over.name }), ...(typeof over?.ability === "string" && { ability: over.ability }) });
const says = { kinds: { name: "name", ability: "ability" }, text: (entry, key) => entry[key], title: "Moth", lay };

test("the catalogue keeps what the note says with the entry, and never with the English entry", () => {
  const over = { name: "Motte", ability: "Ziehe eine Karte.", m: ["ability"] };
  const shown = withNote(english, lay(over), over, says);
  const record = noteOf(shown);
  assert.equal(record.id, 7);
  assert.equal(record.title, "Moth");
  assert.equal(record.printed, true);
  assert.deepEqual(record.named, [{ key: "ability", kind: "ability", from: "machine", credit: null, current: "Ziehe eine Karte." }]);
  assert.deepEqual(textMarks(shown, "ability"), { "data-translation": "ability" });
  assert.equal(textMarks(shown, "name"), null);
  // Printed throughout: the entry as it was handed in, with no note.
  const printed = lay({ name: "Motte" });
  assert.equal(withNote(english, printed, { name: "Motte" }, says), printed);
  assert.equal(noteOf(printed), null);
  // A language that names a text it left as the English one: the note is not the English entry's.
  const same = withNote(english, english, { name: "Moth", m: ["name"] }, says);
  assert.notEqual(same, english);
  assert.ok(noteOf(same));
  assert.equal(noteOf(english), null);
  for (const nothing of [null, undefined, {}, "x"]) assert.equal(noteOf(nothing), null);
});

test("the note is told whether a machine translated one of the texts it names, and says so only then", () => {
  const noted = (over) => noteOf(withNote(english, lay(over), over, says));
  // A machine's text, alone or beside a credited one.
  assert.equal(noted({ ability: "Ziehe eine Karte.", m: ["ability"] }).machine, true);
  assert.equal(noted({ name: "Motte", ability: "Ziehe eine Karte.", m: ["ability"], c: { name: WIKIDATA } }).machine, true);
  // A name from Wikidata, or players' wording, and nothing else: no machine's.
  assert.equal(noted({ name: "Motte", c: { name: WIKIDATA } }).machine, false);
  assert.equal(noted({ ability: "Ziehe eine Karte.", c: { ability: "Tuesday table" } }).machine, false);
  // A credit wins over the machine's list: that text is not a machine's.
  assert.equal(noted({ ability: "Ziehe eine Karte.", m: ["ability"], c: { ability: "Tuesday table" } }).machine, false);
  // The box says the one sentence or the other by it.
  assert.match(
    read("src/i18n/TranslationNote.jsx"),
    /\{record\.machine\s*\? t\("A machine translated the texts named here, not the publisher\.[^"]*"\)\s*: t\("The texts named here are not the publisher's\.[^"]*"\)\}/
  );
});

test("the English text swaps the named texts and no others", () => {
  const over = { name: "Motte", ability: "Ziehe eine Karte.", m: ["ability"], c: {} };
  const shown = withNote(english, lay(over), over, says);
  const swapped = noteOf(shown).inEnglish();
  assert.equal(swapped.ability, "Draw a card.");
  assert.equal(swapped.name, "Motte");
  assert.equal(swapped.cost, 2);
  assert.equal(noteOf(shown).inEnglish(), swapped, "worked out once");
  // The swapped entry says which of its texts are English, for the page to mark them.
  assert.deepEqual(textMarks(swapped, "ability"), { "data-translation": "ability", lang: "en", dir: "ltr" });
  assert.equal(textMarks(swapped, "name"), null);
  assert.equal(noteOf(swapped).english, true);
  assert.equal(noteOf(shown).english, false);
  assert.notEqual(swapped, english);
  // English words are drawn by English rules, the others by the language's.
  const t = translator({ language: "de", sentenceEnd: "。", texts: {} });
  assert.equal(lookupFor(swapped, "ability", t).sentenceEnd, ".");
  assert.equal(lookupFor(swapped, "name", t), t);
  assert.equal(lookupFor(shown, "ability", t), t);
  // A text that another key holds as well goes with it.
  const twice = { ability: "x", printings: [{ ability: "x" }], m: ["ability"] };
  let laid = null;
  const kept = withNote(english, { ...english, ability: "x" }, twice, { ...says, also: { ability: ["printings"] }, lay: (rest) => ((laid = rest), lay(rest)) });
  noteOf(kept).inEnglish();
  assert.deepEqual(Object.keys(laid), ["m"]);
});

// ---- A text the language does not carry

const ENGLISH_TEXT = { lang: "en", dir: "ltr" };

test("a text the language does not carry is drawn by English rules and says that it is English, and a text it carries does not", () => {
  const t = translator({ language: "de", sentenceEnd: "。", texts: {} });
  // The language gives the name, a machine's, and has no ability.
  const over = { name: "Motte", m: ["name"] };
  const shown = withNote(english, lay(over), over, says);
  assert.deepEqual(leftInEnglish(english, over, says), ["ability"]);
  assert.equal(shown.ability, "Draw a card.");
  // The ability: the language and direction of English, and the English lookup.
  assert.deepEqual(textMarks(shown, "ability"), ENGLISH_TEXT);
  assert.equal(lookupFor(shown, "ability", t), translator(null));
  assert.equal(lookupFor(shown, "ability", t).sentenceEnd, ".");
  // It is not the note's: the note has no row for it, and it has no mark of the note.
  assert.deepEqual(noteOf(shown).named.map((row) => row.key), ["name"]);
  assert.deepEqual(Object.keys(textMarks(shown, "ability")), ["lang", "dir"]);
  // The name, which the language carries, is as it was: the note's mark, the language's lookup.
  assert.deepEqual(textMarks(shown, "name"), { "data-translation": "name" });
  assert.equal(lookupFor(shown, "name", t), t);
  // Shown in English on the visitor's wish, the name is English as before, and the ability still is.
  const swapped = noteOf(shown).inEnglish();
  assert.deepEqual(textMarks(swapped, "name"), { "data-translation": "name", ...ENGLISH_TEXT });
  assert.deepEqual(textMarks(swapped, "ability"), ENGLISH_TEXT);
  assert.equal(lookupFor(swapped, "ability", t), translator(null));

  // A printed edition's name and no ability: the entry has no note, and its ability says that it is English.
  const nameOnly = { name: "Motte" };
  const printed = withNote(english, lay(nameOnly), nameOnly, says);
  assert.equal(noteOf(printed), null);
  assert.equal(textMarks(printed, "name"), null);
  assert.equal(lookupFor(printed, "name", t), t);
  assert.deepEqual(textMarks(printed, "ability"), ENGLISH_TEXT);
  assert.equal(lookupFor(printed, "ability", t).sentenceEnd, ".");

  // Every text carried and none named: the entry as it was handed in, and nothing is said of it.
  const both = { name: "Motte", ability: "Ziehe eine Karte." };
  const whole = lay(both);
  assert.equal(withNote(english, whole, both, says), whole);
  assert.deepEqual([textMarks(whole, "name"), textMarks(whole, "ability")], [null, null]);
  assert.equal(lookupFor(whole, "ability", t), t);

  // An entry the file has no part for: every text of it is English, and it is never the English entry itself.
  for (const nothing of [undefined, null, {}, { m: ["name", "ability"] }]) {
    const all = withNote(english, english, nothing, says);
    assert.notEqual(all, english);
    assert.deepEqual(all, english);
    assert.equal(noteOf(all), null);
    assert.deepEqual([textMarks(all, "name"), textMarks(all, "ability")], [ENGLISH_TEXT, ENGLISH_TEXT]);
  }
  // The English entry says nothing, whatever was made of it: the English page is as it was.
  assert.deepEqual([textMarks(english, "name"), textMarks(english, "ability"), noteOf(english)], [null, null, null]);
  assert.equal(lookupFor(english, "ability", t), t);
  for (const nothing of [null, undefined, {}, "x"]) assert.equal(textMarks(nothing, "ability"), null);
});

test("a text of symbols only, a text the English entry does not have and a name that stays English are not said to be English", () => {
  const kinds = { name: "name", ability: "ability", note: "text" };
  const text = (entry, key) => entry[key];
  const egg = { id: 8, name: "Egg Moth", ability: "[Egg] [VP-2]", note: null };
  const telling = { kinds, text, title: "Egg Moth", lay: (over) => ({ ...egg, ...over }) };
  // Symbols have no word, so they are no language's; an entry without a note has no text there.
  assert.deepEqual(leftInEnglish(egg, {}, telling), ["name"]);
  assert.deepEqual(leftInEnglish({ ...egg, ability: "[Egg] per [Cave]" }, {}, telling), ["name", "ability"]);
  assert.deepEqual(leftInEnglish({ ...egg, note: "Once." }, { name: "Eimotte" }, telling), ["note"]);
  // A name the site says stays English unsaid: with nothing else left, the entry is handed back as it is.
  assert.deepEqual(leftInEnglish(egg, {}, { ...telling, names: ["name"] }), []);
  assert.equal(withNote(egg, egg, undefined, { ...telling, names: ["name"] }), egg);
  assert.equal(textMarks(egg, "name"), null);
  const worded = { ...egg, ability: "Draw a card." };
  const shown = withNote(worded, worded, undefined, { ...telling, names: ["name"] });
  assert.deepEqual([textMarks(shown, "name"), textMarks(shown, "ability"), textMarks(shown, "note")], [null, ENGLISH_TEXT, null]);
  // A text that another key of the file holds as well is carried under either.
  const also = { ability: ["printings"] };
  assert.deepEqual(leftInEnglish(english, { name: "Motte", printings: [{ ability: "x" }] }, { ...says, also }), []);
  assert.deepEqual(leftInEnglish(english, { name: "Motte", printings: [{ ability: "x" }] }, says), ["ability"]);
  // What a file gives as nothing is not carried.
  assert.deepEqual(leftInEnglish(english, { name: null, ability: undefined }, says), ["name", "ability"]);
});

test("a file says whether it holds machine translation, and whether its cards have notes", () => {
  assert.equal(machineIn(null), false);
  assert.equal(machineIn({ texts: {}, cards: { 1: { name: "a" } } }), false);
  assert.equal(machineIn({ machine: true }), true);
  assert.equal(machineIn({ machine: "yes" }), false);
  assert.equal(machineIn({ cards: { 1: { name: "a", m: ["name"] } } }), true);
  assert.equal(machineIn({ cards: { 1: { name: "a", m: [] } } }), false);
  // Wikidata's name and players' wording are no machine's, and have a note.
  const credited = { cards: { 1: { name: "a", c: { name: WIKIDATA } } } };
  assert.equal(machineIn(credited), false);
  assert.equal(notesIn(credited), true);
  assert.equal(notesIn({ machine: true, cards: { 1: { name: "a" } } }), false);
  assert.equal(notesIn({ cards: { 1: { name: "a", m: ["name"] } } }), true);
  assert.equal(notesIn(undefined), false);
});

// ---- The form's address

test("the form's address fills the fields from what the visitor was looking at", () => {
  const address = issueAddress({ repository, language: "de", title: "Moth & Flame", card: 7, field: "ability", current: "Ziehe 1 Karte: [Egg] + 50 %?" });
  const { origin, pathname, searchParams } = new URL(address);
  assert.equal(`${origin}${pathname}`, `https://github.com/navarog/${site}/issues/new`);
  assert.deepEqual(Object.fromEntries(searchParams), {
    template: FORM,
    title: "[de] Moth & Flame",
    language: "de",
    card: "7",
    field: "ability",
    current: "Ziehe 1 Karte: [Egg] + 50 %?",
  });
  // With the language alone, as the footer's button opens it.
  assert.deepEqual(Object.fromEntries(new URL(issueAddress({ repository, language: "pt-br" })).searchParams), { template: FORM, title: "[pt-br]", language: "pt-br" });
  // A card whose id is 0 is a card.
  assert.equal(new URL(issueAddress({ repository, language: "de", card: 0 })).searchParams.get("card"), "0");
});

test("the text shown is handed over only while the address stays under 2,000 characters", () => {
  assert.equal(LIMIT, 2000);
  const fields = { repository, language: "th", title: "ruling c-1", card: "c-1", field: "ruling" };
  const without = issueAddress(fields);
  assert.equal(new URL(without).searchParams.has("current"), false);
  // Just under, with letters that take one character each in an address.
  const room = LIMIT - 1 - without.length - "&current=".length;
  const fits = issueAddress({ ...fields, current: "a".repeat(room) });
  assert.equal(fits.length, LIMIT - 1);
  assert.equal(new URL(fits).searchParams.get("current"), "a".repeat(room));
  // One more letter: the address goes without the text, and is the same as with none.
  assert.equal(issueAddress({ ...fields, current: "a".repeat(room + 1) }), without);
  // Thai takes nine characters of an address for each letter.
  const thai = "ก".repeat(250);
  assert.equal(issueAddress({ ...fields, current: thai }), without);
  assert.ok(issueAddress({ ...fields, current: "ก".repeat(100) }).length < LIMIT);
  assert.equal(new URL(issueAddress({ ...fields, current: "ก".repeat(100) })).searchParams.get("current"), "ก".repeat(100));
});

// ---- The form

test("the repository has the form the address names, with the fields the address fills", () => {
  const form = read(`.github/ISSUE_TEMPLATE/${FORM}`);
  const ids = [...form.matchAll(/^\s+id: (\w+)$/gm)].map((match) => match[1]);
  assert.deepEqual(ids, ["language", "card", "field", "current", "suggestion", "source", "printed"]);
  // What the button fills is a field of the form, by its id.
  const filled = [...new URL(issueAddress({ repository, language: "de", title: "x", card: 1, field: "name", current: "y" })).searchParams.keys()];
  assert.deepEqual(filled, ["template", "title", "language", "card", "field", "current"]);
  for (const name of filled.slice(2)) assert.ok(ids.includes(name), name);
  // One block for each field, by its id.
  const block = (id) => form.slice(form.indexOf(`id: ${id}\n`), form.indexOf("  - type:", form.indexOf(`id: ${id}\n`)) >>> 0);
  // The visitor's own wording is theirs to write, and has to be there.
  assert.match(block("suggestion"), /required: true/);
  assert.doesNotMatch(block("suggestion"), /\bvalue:/);
  assert.match(block("source"), /the printed edition/);
  assert.match(block("source"), /my own wording/);
  assert.match(block("printed"), /This is the printed wording/);
  assert.match(form.slice(form.lastIndexOf("  - type:", form.indexOf("id: printed"))), /type: checkboxes/);
  // A label is applied only where the repository has it.
  assert.match(form, /^labels: \["translation"\]$/m);
  // Nothing of one site in it: the same form in every repository.
  assert.doesNotMatch(form, /wyrm|fin|expedition/i);
});

// ---- The address is never an element's

test("the form is opened by a button that puts the address together when it is pressed", () => {
  const button = read("src/i18n/Correction.jsx");
  assert.equal(button.match(/window\.open\(/g).length, 1);
  assert.match(button, /window\.open\(issueAddress\(\{[^}]*\}\), "_blank", "noopener"\);/);
  assert.match(button, /<button\s+type="button"/);
  // No link, here or in the note, and nothing that keeps an address.
  for (const path of ["src/i18n/Correction.jsx", "src/i18n/TranslationNote.jsx"]) {
    const code = read(path);
    assert.doesNotMatch(code, /<a\b|href|location\.|useMemo|useState\([^)]*issueAddress/, path);
  }
  assert.equal(read("src/i18n/TranslationNote.jsx").match(/issueAddress/), null);
  // The repository is this site's, from the list of the sites.
  assert.match(button, /sites\.find\(\(site\) => site\.id === thisSite\(\)\)\?\.source/);
  assert.equal(repository, `https://github.com/navarog/${site}`);
  // Nowhere else does the site's code know of the form.
  const elsewhere = ["src/footer/Footer.jsx", ...(existsSync(url("src/rulings/RulingItem.jsx")) ? ["src/rulings/RulingItem.jsx"] : [])];
  for (const path of elsewhere) assert.doesNotMatch(read(path), /issues\/new|issueAddress|window\.open/, path);
});

// ---- The words, and the pictures

test("every word of the note goes through the lookup, each sentence whole", () => {
  const said = interfaceTexts().texts;
  const text = (wording) => said.find((entry) => entry.text === wording);
  const SENTENCES = [
    "About this translation",
    "Name|what a card is called, in the note about its translation",
    "Ability|a card's ability, in the note about its translation",
    "Card text",
    "machine translation",
    "the species' usual name in this language, from Wikidata",
    "translated by players ({name})",
    "A machine translated the texts named here, not the publisher. They may be wrong. When in doubt, the English text counts.",
    "The texts named here are not the publisher's. They may be wrong. When in doubt, the English text counts.",
    "The other texts on this card are from the printed edition.",
    "Show the English text",
    "Hide the English text",
    "Suggest a better translation",
    "Card names and texts come from the printed edition where one exists. Everything else is machine translation, marked <mark></mark> on the card.",
  ];
  const OF_RULINGS = ["Translated from the English ruling. The English text is the official one.", "English original"];
  for (const wording of SENTENCES) assert.ok(text(wording), `not handed to the lookup: ${wording}`);
  // A site with rulings says two things more.
  const rulings = existsSync(url("src/rulings/RulingItem.jsx"));
  for (const wording of OF_RULINGS) assert.equal(!!text(wording), rulings, wording);
  assert.deepEqual(interfaceTexts().problems, []);
  // A label is shown without what tells it apart from the same word elsewhere.
  assert.equal(translator(null)("Name|what a card is called, in the note about its translation"), "Name");
  assert.equal(translator(null)("Ability|a card's ability, in the note about its translation"), "Ability");
});

test("the ⓘ is the library's icon, and nothing is drawn for the note", () => {
  for (const path of ["src/i18n/TranslationNote.jsx", "src/footer/Footer.jsx"]) {
    const code = read(path);
    assert.match(code, /import InfoOutlinedIcon from "@mui\/icons-material\/InfoOutlined";/, path);
    assert.doesNotMatch(code, /<svg|<path|<canvas|ⓘ[^\n]*["'`]\s*[,)}]/, path);
  }
  // A card's mark holds that icon and nothing typed.
  assert.match(read("src/i18n/TranslationNote.jsx"), /className="translation-note-mark"[^>]*>\s*<InfoOutlinedIcon fontSize="inherit" aria-hidden="true" \/>\s*<\/button>/);
  const css = read("src/i18n/TranslationNote.css");
  assert.doesNotMatch(css, /url\(|gradient|clip-path|mask/);
  // What a style sheet writes into the page is empty: an area that takes a press, not a picture.
  for (const [, content] of css.matchAll(/(?<![-\w])content:\s*([^;]+);/g)) assert.equal(content, '""');
  // The typed character stands in no text of the lookup: fonts lack it.
  for (const entry of interfaceTexts().texts) assert.doesNotMatch(entry.text, /ⓘ/, entry.text);
});

test("the site tells the note of its cards, and draws each card in a place that can hold one", () => {
  const catalogue = read("src/search/catalogue.js");
  assert.match(catalogue, /import \{ withNote \} from "\.\.\/i18n\/provenance\.mjs";/);
  assert.match(catalogue, /withNote\(/);
  // What the note calls a text is one of three kinds.
  const kinds = [...catalogue.matchAll(/^const \w+_TEXTS = \{([^}]*)\};$/gm)].flatMap((match) => [...match[1].matchAll(/: "(\w+)"/g)].map((kind) => kind[1]));
  assert.ok(kinds.length > 0, "the catalogue names no kinds of text");
  for (const kind of kinds) assert.ok(["name", "ability", "text"].includes(kind), kind);
  const app = read("src/App.js");
  assert.match(app, /import CardPlace, \{ useTranslationNotes \} from "\.\/i18n\/TranslationNote";/);
  assert.equal(app.match(/<CardPlace\b/g).length, 1);
  assert.match(app, /<Card data=\{shown\} \/>/);
});
