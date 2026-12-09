// The plumbing for showing the site in another language (src/i18n, README
// "Languages"): the lookup every text of the interface goes through, the
// rules for `lang` in the address, the laying of a language's card texts
// over the English ones, and the places that used to read English as a
// pattern. Whatever languages the site ships, the browser tests
// (e2e/i18n.spec.mjs) run it in a made-up language.
//
// The same file in wyrmsearch, finsearch and expeditions. The shared files
// are pinned by checksum, like the consent banner's; after an intended
// change to one, make it in all three repos and put the new checksums here
// (sha256sum src/i18n/* scripts/i18n-texts.mjs e2e/made-up-language.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import {
  ENGLISH,
  LANG_PARAM,
  languageCode,
  languageOf,
  languageToWrite,
  layOver,
  plainPattern,
  sortingLocale,
  translator,
  withoutNote,
} from "../src/i18n/i18n.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";
import { nameSuggester } from "../src/suggest/suggest.mjs";
import { allShown, chipName, clickDoes, clickSays, hiddenMatches, listWords, shownSentence } from "../src/kinds/kinds.mjs";
import chips from "../e2e/count-chips.site.mjs";
import { languageFile, madeUp } from "../e2e/made-up-language.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const readJson = (path) => JSON.parse(read(path));
const sha256 = (path) => createHash("sha256").update(readFileSync(url(path))).digest("hex");

const SHARED = {
  "src/i18n/i18n.mjs": "3f6489b6fb9c919ae68c1936c6cab45759647252b918473516b8b7ae8cb41a8e",
  "src/i18n/files.js": "9f3f346ecf7853d2ceeeb39cda36aaa945dbc0e5c4639601978cb6ce41c6aa5a",
  "src/i18n/language.js": "51a9739897c6ac7556ff0a9e5807cdb912ad2c0559344e11370d6042fc30051c",
  "scripts/i18n-texts.mjs": "08f39bfa7eed2edd92bb2020568a58d59c85a0d253798e5325f8aa3ffaf6b217",
  "e2e/made-up-language.mjs": "417399295c184a36f90005b3770c1d263a949758827f899fbe3262e7c7054fed",
  "src/i18n/languages.mjs": "54a2d85e8ecf9d2999a55481daf28aefdba72bd189d757ef654c129f4ef765c2",
  "src/i18n/visitor.js": "6aaf73a87937d47800ba8c78d0a8984561ee86885f7405054bff99257d0c134f",
  "src/i18n/LanguagePicker.jsx": "666a28ec1ab3269140b2f644cc2559dbc8bb61e20ae8da1f0f5ed22b2583520a",
  "src/i18n/FirstVisit.jsx": "ae2b6cfe6e8a1542def79a4e9e79ca1933a34be90fb36d3ac2309afbd236e3d4",
  "src/i18n/Languages.css": "b3eab5dfed283982d792c37a1806c4bed00c7e8e816eb35cd2fb73fa89ce75b6",
  "e2e/language-choice.spec.mjs": "ca4ffa1d5415190c8c8ebf019899136e78c805388c0295d1710275bfcaaee893",
  "test/languages.test.mjs": "ddfdbdac9de09b8260f48c869295b57b8f345be17f403519561e04a535890e7e",
  "src/note/note.mjs": "43631b15fa5f3a889dd1852c2a1c99e15fac5e4f618788e786e872836c5498c8",
  "src/note/useNote.js": "f6133c31821d72e740f832dec9f0b5a87033ae1035978bd1c6dc49c88f6d7e58",
  "src/i18n/provenance.mjs": "3571c9c00b70843a5d3a8c001f790ef95d4da3d9c139379569facd3ce4242357",
  "src/i18n/correction.mjs": "81180eba37372dab2b2267cd68b922d1b680a83189b3a0ebe7facf7f0859022f",
  "src/i18n/Correction.jsx": "76156a44de5f5045da381fed32dc444c25bf32edc79384b01732d0689b2f6164",
  "src/i18n/TranslationNote.jsx": "b87aebd63df96cafbd5954e7f4c4ae93a90fc36b0d5b56db3e076a4f63601041",
  "src/i18n/TranslationNote.css": "ed2d466662dbb20f6c8ff6f3e6458b74227840b1215e436c1f8221e9e9929b13",
  "e2e/translation-note.spec.mjs": "8182aeca03e5437a579b64cd8b7c3c33c8290cc64b3c6540b26786923d87de99",
  "test/translation-note.test.mjs": "0737892a680d5f3b46b4ca77e4ba8da64996862c45075702d72792cf68333ce1",
  ".github/ISSUE_TEMPLATE/translation.yml": "31073dd8d366ff1cbb406ba3ef3c4d7bf9241003c1ffc0ede95e34057c8623d1",
};

const site = readJson("package.json").name;

// Where each site writes and reads the view in the address.
const ADDRESS = {
  wyrmsearch: "src/search/address.mjs",
  finsearch: "src/search/filters.mjs",
  expeditions: "src/search/address.mjs",
};
const address = await import(url(ADDRESS[site]));

test("the shared language files are the same in all three repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});

test("a file of the browser tests that a shared file names is there", () => {
  // A comment that names a file sends its reader to that file.
  for (const path of Object.keys(SHARED).filter((path) => /\.(mjs|jsx?|css)$/.test(path)))
    for (const named of new Set(read(path).match(/\be2e\/[\w.-]+\.mjs\b/g) || []))
      assert.ok(existsSync(url(named)), `${path} names ${named}, which is no file`);
});

// ---- The lookup

test("English is what the code says: without a language every text comes back as written", () => {
  const t = translator(null);
  assert.equal(t("Close"), "Close");
  assert.equal(t("Has rulings ({count})", { count: 3 }), "Has rulings (3)");
  assert.equal(t.plural(1, "{count} ruling", "{count} rulings"), "1 ruling");
  assert.equal(t.plural(0, "{count} ruling", "{count} rulings"), "0 rulings");
  assert.equal(t.plural(2, "{count} ruling for {title}", "{count} rulings for {title}", { title: "Moth" }), "2 rulings for Moth");
  assert.deepEqual(t.rich("see the <page>{game} page</page>.", { game: "Wyrmspan", page: (parts) => `[${parts.join("|")}]` }), [
    "see the ",
    "[Wyrmspan| page]",
    ".",
  ]);
  assert.equal(t.symbol("Egg"), "Egg");
  assert.equal(t.upper("Moth dragon"), "MOTH DRAGON");
  assert.deepEqual([t.language, t.dir, t.sentenceEnd], [ENGLISH, "ltr", "."]);
  assert.equal(translator(undefined), t);
});

test("a language's text stands for the English one, and a text it lacks stays English", () => {
  const t = translator({
    language: "de",
    texts: { Close: "Schließen", "Has rulings ({count})": "Mit Regelfragen ({count})", Empty: "", Wrong: 5 },
    symbols: { Egg: "Ei" },
  });
  assert.equal(t("Close"), "Schließen");
  assert.equal(t("Has rulings ({count})", { count: 3 }), "Mit Regelfragen (3)");
  assert.equal(t("Clear"), "Clear");
  // An empty translation is a translation; a value that is no text is none.
  assert.equal(t("Empty"), "");
  assert.equal(t("Wrong"), "Wrong");
  assert.equal(t.symbol("Egg"), "Ei");
  assert.equal(t.symbol("Milk"), "Milk");
  assert.equal(t.language, "de");
  // A text is never looked up by a name every object has.
  assert.equal(t("constructor"), "constructor");
  assert.equal(t.symbol("toString"), "toString");
});

test("values are put in by name, in whatever order the language has them", () => {
  const t = translator({ language: "de", texts: { "{count} of {total}": "von {total}: {count}", "{a}{a}": "{a}-{b}-{a}" } });
  assert.equal(t("{count} of {total}", { count: 2, total: 9 }), "von 9: 2");
  // A name that is not given stays as it is written.
  assert.equal(t("{a}{a}", { a: "x" }), "x-{b}-x");
  assert.equal(t("{a}{a}"), "{a}-{b}-{a}");
});

test("a text with a count takes the form the language has for that count", () => {
  // One form for one and one for the rest, as in English.
  const two = translator({ language: "de", texts: { "{count} ruling": "{count} Regelfrage", "{count} rulings": "{count} Regelfragen" } });
  assert.equal(two.plural(1, "{count} ruling", "{count} rulings"), "1 Regelfrage");
  assert.equal(two.plural(7, "{count} ruling", "{count} rulings"), "7 Regelfragen");
  // More forms: by plural category, under the text for the rest.
  const polish = translator({
    language: "pl",
    texts: { "{count} rulings": { one: "{count} orzeczenie", few: "{count} orzeczenia", many: "{count} orzeczeń", other: "{count} orzeczenia" } },
  });
  const said = (count) => polish.plural(count, "{count} ruling", "{count} rulings");
  assert.deepEqual([1, 2, 5, 22, 25].map(said), ["1 orzeczenie", "2 orzeczenia", "5 orzeczeń", "22 orzeczenia", "25 orzeczeń"]);
  // A form the language left out is its form for the rest, and without that the English.
  const some = translator({ language: "pl", texts: { "{count} rulings": { other: "{count} x" }, mechs: { one: "mech" } } });
  assert.equal(some.plural(5, "{count} ruling", "{count} rulings"), "5 x");
  assert.equal(some.plural(5, "mech", "mechs"), "mechs");
  // A language tag the browser does not know: the form for the rest.
  const unknown = translator({ language: "not a tag", texts: { "{count} rulings": { one: "one", other: "{count} other" } } });
  assert.equal(unknown.plural(1, "{count} ruling", "{count} rulings"), "1 other");
});

test("a text with parts in tags keeps its parts, wherever the language puts them", () => {
  const link = (parts, key) => ({ link: parts, key });
  const t = translator({
    language: "de",
    texts: {
      "see the <page>{game} page</page>.": "<page>Seite zu {game}</page> ansehen.",
      "<a>one</a> and <b>two</b>": "<b>zwei</b>, <a>eins</a>",
      "no <page>tag</page> left": "ohne Verweis",
    },
  });
  assert.deepEqual(t.rich("see the <page>{game} page</page>.", { game: "Wyrmspan", page: link }), [
    { link: ["Seite zu ", "Wyrmspan"], key: 0 },
    " ansehen.",
  ]);
  assert.deepEqual(t.rich("<a>one</a> and <b>two</b>", { a: ([text]) => `a:${text}`, b: ([text]) => `b:${text}` }), ["b:zwei", ", ", "a:eins"]);
  assert.deepEqual(t.rich("no <page>tag</page> left", { page: link }), ["ohne Verweis"]);
  // A tag nothing is given for is shown as its text.
  assert.deepEqual(translator(null).rich("<a>one</a> and <b>two</b>", { a: ([text]) => `a:${text}` }), ["a:one", " and ", "two"]);
  // Also a tag with the name of something every object has: only what the
  // values hold themselves is called.
  assert.deepEqual(translator(null).rich("<toString>one</toString> and <constructor>two</constructor>", {}), ["one", " and ", "two"]);
  const odd = translator({ language: "de", texts: { "see the <page>rules</page>": "<valueOf>Regeln</valueOf> <hasOwnProperty>ansehen</hasOwnProperty>" } });
  assert.deepEqual(odd.rich("see the <page>rules</page>", { page: link }), ["Regeln", " ", "ansehen"]);
});

// The page was put together from these pieces while the code said
// `{game} cards` between two tags; see t.rich in src/i18n/i18n.mjs.
test("a text in pieces keeps each value as a piece of its own", () => {
  const t = translator(null);
  assert.deepEqual(t.rich("{game} cards", { game: "Wingspan" }), ["Wingspan", " cards"]);
  assert.deepEqual(t.rich("Team {number} of {game}", { number: 2, game: "Expeditions" }), ["Team ", "2", " of ", "Expeditions"]);
  assert.deepEqual(t.rich("for {game}. {game} and", { game: "Finspan" }), ["for ", "Finspan", ". ", "Finspan", " and"]);
  // A name that is not given stays as it is written; no piece is empty.
  assert.deepEqual(t.rich("{game} cards"), ["{game}", " cards"]);
  assert.deepEqual(t.rich("{a}{b}", { a: "", b: "b" }), ["b"]);
  assert.deepEqual(t.rich("Close"), ["Close"]);
  const de = translator({ language: "de", texts: { "{game} cards": "Karten von {game}" } });
  assert.deepEqual(de.rich("{game} cards", { game: "Wingspan" }), ["Karten von ", "Wingspan"]);
});

test("capitals follow the language's own rules", () => {
  assert.equal(translator({ language: "tr" }).upper("istanbul"), "İSTANBUL");
  assert.equal(translator({ language: "de" }).upper("istanbul"), "ISTANBUL");
  assert.equal(translator({ language: "not a tag" }).upper("istanbul"), "ISTANBUL");
});

test("words are listed by the language's own rule, and in English as the site wrote them", () => {
  const lists = [[], ["a"], ["a", "b"], ["a", "b", "c"], ["a", "b", "c", "d"]];
  assert.deepEqual(lists.map(translator(null).list), ["", "a", "a and b", "a, b and c", "a, b, c and d"]);
  // The browser's rule for a language it knows, whatever the file says.
  assert.equal(translator({ language: "de" }).list(["a", "b", "c"]), "a, b und c");
  assert.equal(translator({ language: "ja" }).list(["a", "b", "c"]), "a、b、c");
  assert.equal(translator({ language: "es", texts: { "{list} and {last}": "x" } }).list(["a", "b"]), "a y b");
  // A language it has no rule for writes the two texts its own way, and
  // without them as English does.
  const own = { "{list}, {next}": "{list}; {next}", "{list} and {last}": "{last} after {list}" };
  assert.equal(translator({ language: "qps-ploc", texts: own }).list(["a", "b", "c"]), "c after a; b");
  assert.equal(translator({ language: "qps-ploc" }).list(["a", "b", "c"]), "a, b and c");
  assert.equal(translator({ language: "not a tag", texts: own }).list(["a", "b"]), "b after a");
  // So does a browser that has no rules for lists at all.
  const rules = Intl.ListFormat;
  try {
    Intl.ListFormat = undefined;
    assert.equal(translator({ language: "de", texts: own }).list(["a", "b", "c"]), "c after a; b");
  } finally {
    Intl.ListFormat = rules;
  }
  // Whatever it is given is listed as text.
  assert.equal(translator(null).list([1, 2]), "1 and 2");
});

test("a note after a bar tells two texts apart and is never shown", () => {
  const t = translator(null);
  assert.equal(withoutNote("mechs|after a number"), "mechs");
  assert.equal(withoutNote("mechs"), "mechs");
  assert.equal(t("mechs|after a number"), "mechs");
  assert.deepEqual([1, 2].map((count) => t.plural(count, "mech|after a number", "mechs|after a number")), ["mech", "mechs"]);
  assert.deepEqual(t.rich("the <b>mechs</b>|in a link", { b: (parts) => parts.join("").toUpperCase() }), ["the ", "MECHS"]);
  // The same word, said two ways by a language that needs to.
  const slovak = translator({
    language: "sk",
    texts: { mechs: "mechy", "mechs|after a number": { one: "mech", few: "mechy", other: "mechov" } },
  });
  assert.equal(slovak("mechs"), "mechy");
  assert.deepEqual(
    [1, 3, 7].map((count) => slovak.plural(count, "mech|after a number", "mechs|after a number")),
    ["mech", "mechy", "mechov"]
  );
  // A form the language left out is the English one, without the note.
  const some = translator({ language: "sk", texts: { "mechs|after a number": { one: "mech" } } });
  assert.equal(some.plural(7, "mech|after a number", "mechs|after a number"), "mechs");
  // What a language says is shown as it says it.
  assert.equal(translator({ language: "xx", texts: { a: "b|c" } })("a"), "b|c");
});

test("a language says where a sentence ends and which way it is written", () => {
  assert.equal(translator({ language: "zh-Hans", sentenceEnd: "。" }).sentenceEnd, "。");
  // One character; anything else is the full stop.
  for (const sentenceEnd of ["", "...", 5, null, undefined]) assert.equal(translator({ language: "xx", sentenceEnd }).sentenceEnd, ".");
  assert.equal(translator({ language: "ar", dir: "rtl" }).dir, "rtl");
  for (const dir of ["ltr", "RTL", "up", undefined]) assert.equal(translator({ language: "xx", dir }).dir, "ltr");
});

test("the same file gives the same lookup, so a change of language can be told", () => {
  const file = { language: "de", texts: {} };
  assert.equal(translator(file), translator(file));
  assert.notEqual(translator(file), translator({ ...file }));
  assert.notEqual(translator(file), translator(null));
});

test("names are sorted by the language's rules where the browser knows them", () => {
  assert.equal(sortingLocale({ language: "de" }), "de");
  assert.equal(sortingLocale({ language: "not a tag" }), undefined);
  assert.equal(sortingLocale({}), undefined);
  assert.equal(sortingLocale(null), undefined);
});

test("a text made a pattern matches itself and nothing else", () => {
  for (const text of ["AGGRESSIVE", "a.b", "(x)", "a|b", "[Egg]", "1+1", "^$", "\\", "？。"]) {
    const pattern = new RegExp(`^(${plainPattern(text)})$`, "u");
    assert.ok(pattern.test(text), text);
    assert.ok(!pattern.test(`${text}x`), text);
  }
  assert.ok(!new RegExp(`^${plainPattern("a.b")}$`).test("axb"));
});

// ---- A language's card texts

test("a language's texts are laid over a card by name, and change nothing else of it", () => {
  const card = { id: 7, name: "Moth", ability: "Lay [Egg].", VP: 3, tags: ["x"] };
  assert.equal(layOver(card, undefined, ["name", "ability"]), card);
  assert.equal(layOver(card, {}, ["name", "ability"]), card);
  assert.equal(layOver(card, { name: "Moth" }, ["name", "ability"]), card);
  const german = layOver(card, { name: "Motte", VP: 99, id: 1, tags: "y", extra: "z" }, ["name", "ability"]);
  assert.deepEqual(german, { ...card, name: "Motte" });
  assert.notEqual(german, card);
  assert.equal(card.name, "Moth");
  // Only a text is laid over.
  assert.equal(layOver(card, { name: 5, ability: null }, ["name", "ability"]), card);
  // A field the English card does not have can be given, when it is named.
  assert.deepEqual(layOver(card, { keywords: "falter" }, ["name", "keywords"]), { ...card, keywords: "falter" });
});

// ---- The address

test("a language code is two or three letters and up to three more parts, in small letters", () => {
  for (const [raw, code] of [
    ["de", "de"],
    ["DE", "de"],
    [" pt-BR ", "pt-br"],
    ["zh-Hans", "zh-hans"],
    ["qps-ploc", "qps-ploc"],
    ["sr-latn-rs", "sr-latn-rs"],
    ["es-419", "es-419"],
  ])
    assert.equal(languageCode(raw), code, raw);
  for (const raw of ["", " ", "d", "german", "de_DE", "de-", "-de", "de--at", "de-a", "1e", "de-at-x-y-z", "../de", "de/at", "de.js", "ｄｅ", null, undefined, 5, {}])
    assert.equal(languageCode(raw), null, String(raw));
});

test("an address is read by one rule: its language, else English for a search text, else the visitor's own", () => {
  // Until a visitor can choose a language, their own is English.
  assert.equal(languageOf("de", false), "de");
  assert.equal(languageOf("de", true), "de");
  assert.equal(languageOf(null, true), ENGLISH);
  assert.equal(languageOf(null, false), ENGLISH);
  assert.equal(languageOf("--", false), ENGLISH);
  // With a language of their own (the rule is the same on every card search).
  assert.equal(languageOf(null, false, "ja"), "ja");
  assert.equal(languageOf(null, true, "ja"), ENGLISH);
  assert.equal(languageOf("de", false, "ja"), "de");
  assert.equal(languageOf("EN", false, "ja"), ENGLISH);
});

test("the language is written only where the address would be read as another one without it", () => {
  assert.equal(languageToWrite(ENGLISH, false), null);
  assert.equal(languageToWrite(ENGLISH, true), null);
  assert.equal(languageToWrite("de", false), "de");
  assert.equal(languageToWrite("de", true), "de");
  assert.equal(languageToWrite("ja", false, "ja"), null);
  assert.equal(languageToWrite("ja", true, "ja"), "ja");
  assert.equal(languageToWrite(ENGLISH, false, "ja"), ENGLISH);
  assert.equal(languageToWrite(ENGLISH, true, "ja"), null);
  // Whatever is written is read back as the same language.
  for (const own of [ENGLISH, "ja"])
    for (const language of [ENGLISH, "ja", "de"])
      for (const text of [false, true]) assert.equal(languageOf(languageToWrite(language, text, own), text, own), language, `${language} ${text} ${own}`);
});

test("this site keeps the language in the address as a parameter of the view", () => {
  const { VIEW_PARAMS, addressWithoutView, defaultQuery, fromSearchParams, toSearchParams, withView, withoutView } = address;
  assert.equal(LANG_PARAM, "lang");
  assert.ok(VIEW_PARAMS.includes(LANG_PARAM));
  assert.equal(defaultQuery().language, ENGLISH);

  // A link with a search text and no language is English.
  assert.equal(fromSearchParams("?find=egg").language, ENGLISH);
  assert.equal(fromSearchParams("").language, ENGLISH);
  assert.equal(fromSearchParams("?lang=de").language, "de");
  assert.equal(fromSearchParams("?find=egg&lang=DE").language, "de");
  assert.equal(fromSearchParams("?l%61ng=de").language, "de"); // spelt with a percent code
  for (const broken of ["?lang=", "?lang", "?lang=--", "?lang=german", "?lang=de_AT", "?LANG=de", "?language=de"])
    assert.equal(fromSearchParams(broken).language, ENGLISH, broken);

  // Written where it is not what the address would be read as; English never is.
  assert.equal(toSearchParams(defaultQuery()), "");
  assert.equal(toSearchParams({ ...defaultQuery(), language: "de" }), "lang=de");
  assert.equal(toSearchParams({ ...defaultQuery(), text: "ei", language: "de" }), "find=ei&lang=de");
  assert.equal(toSearchParams({ ...defaultQuery(), text: "egg" }), "find=egg");
  assert.equal(toSearchParams({ ...defaultQuery(), text: "egg", language: undefined }), "find=egg");
  // The last of the view's parameters, and read back the same.
  for (const query of [{ ...defaultQuery(), language: "de" }, { ...defaultQuery(), text: "tuck [Egg] & 50%", language: "zh-hans" }]) {
    const written = toSearchParams(query);
    assert.equal([...new URLSearchParams(written).keys()].pop(), LANG_PARAM);
    assert.deepEqual(fromSearchParams(`?${written}`), query);
  }

  // It goes and comes with the view, and parameters of others stay.
  assert.equal(withoutView("?utm_source=bgg&lang=de&find=ei"), "utm_source=bgg");
  assert.equal(withoutView("?l%61ng=de"), "");
  assert.equal(withView("?utm_source=bgg&lang=fr", { ...defaultQuery(), language: "de" }), "utm_source=bgg&lang=de");
  assert.equal(withView("?lang=en&utm_source=bgg", fromSearchParams("?lang=en&utm_source=bgg")), "utm_source=bgg");
  assert.equal(withView("?lang=--", fromSearchParams("?lang=--")), "");

  // Google Analytics is told the address without it.
  const at = (href) => addressWithoutView(new URL(href));
  const page = `https://navarog.github.io/${site}/`;
  assert.equal(at(`${page}?lang=de`), page);
  assert.equal(at(`${page}?find=ei&lang=de`), page);
  assert.equal(at(`${page}?utm_source=bgg&lang=zh-hans`), `${page}?utm_source=bgg`);
});

// ---- The texts in the code

const { texts, problems } = interfaceTexts();
const namesIn = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test("every text handed to the lookup is written out where it is looked up", () => {
  assert.deepEqual(problems, []);
  assert.ok(texts.length > 20, "expected the site's texts");
  for (const { text, files } of texts) {
    assert.ok(text.trim() && text === text.trim(), `${JSON.stringify(text)} in ${files}`);
    assert.ok(!/[\n\t]| {2}/.test(text), `${JSON.stringify(text)} in ${files}`);
  }
});

test("the texts of a count name the same values, and tags are closed and not nested", () => {
  for (const entry of texts) {
    if (entry.kind === "plural") assert.deepEqual(namesIn(entry.one), namesIn(entry.text), entry.text);
    const tags = [...entry.text.matchAll(/<(\/?)(\w+)>/g)];
    if (entry.kind !== "rich") assert.equal(tags.length, 0, `${entry.text}: tags are for t.rich`);
    assert.equal(tags.length % 2, 0, entry.text);
    tags.forEach(([, closing, name], index) => {
      assert.equal(closing, index % 2 ? "/" : "", entry.text);
      if (index % 2) assert.equal(name, tags[index - 1][2], entry.text);
    });
  }
});

test("the page's title is nobody's to change: Google's tag reads it", () => {
  // It is the same in every language (README, "Languages"), so no code
  // writes it, and it is not a text of the lookup. The description and the
  // preview texts stay English with it.
  const html = read("public/index.html");
  const title = /<title>([^<]+)<\/title>/.exec(html)[1];
  assert.ok(title);
  const sources = (dir) =>
    readdirSync(url(dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? sources(`${dir}/${entry.name}`) : /\.(js|jsx|mjs)$/.test(entry.name) ? [`${dir}/${entry.name}`] : []
    );
  for (const path of sources("src")) assert.doesNotMatch(read(path), /document\s*\.\s*title|\.title\s*=[^=]/, path);
  for (const { text } of texts) assert.notEqual(text, title);
});

test("the site ships no language but those of its list, each in a file the browser can ask for", async () => {
  // The list of languages a visit can ask for (src/i18n/language.js), and
  // the files beside it; test/languages.test.mjs holds both against what
  // the site says it ships.
  const list = (await import(`data:text/javascript,${encodeURIComponent(read("public/i18n/languages.js"))}`)).default;
  const codes = list.map((entry) => languageCode(entry.code));
  assert.ok(codes.every(Boolean) && new Set(codes).size === codes.length, "each entry has a code of its own");
  const languageFiles = readdirSync(url("public/i18n")).filter((name) => name !== "languages.js" && !name.endsWith(".rulings.js"));
  assert.deepEqual(languageFiles.sort(), codes.map((code) => `${code}.js`).sort());
  // Each file is one default export, as the browser's import() reads it.
  for (const name of languageFiles) assert.equal(typeof (await import(`data:text/javascript,${encodeURIComponent(read(`public/i18n/${name}`))}`)).default, "object", name);
});

// ---- The count chips beside the search field (src/kinds/)

// Every selection of `keys`: each kind in the list or not.
const selections = (keys) =>
  Array.from({ length: 2 ** keys.length }, (_, bits) => Object.fromEntries(keys.map((key, i) => [key, !!(bits & (1 << i))])));
// What each kind that is out would add, for the note of an empty list.
const HIDDEN = (kinds) => [
  {},
  { [kinds[0].key]: [1] },
  { [kinds[0].key]: [1, 2] },
  { [kinds[0].key]: [1], [kinds[1].key]: [2] },
  Object.fromEntries(kinds.map((kind, index) => [kind.key, [index]])),
];
// All the count chips say, for a list of kinds, in the language of `t`.
const allSaid = (kinds, t) => {
  const said = [];
  for (const selection of selections(kinds.map((kind) => kind.key))) {
    said.push(shownSentence(kinds, selection, ...t));
    for (const kind of kinds) {
      said.push(clickSays(clickDoes(selection, kind.key), kind, ...t));
      for (const count of [0, 1, 2, 7]) said.push(chipName(kind, count, selection, ...t));
    }
  }
  for (const does of ["only", "add", "hide", "all"]) said.push(clickSays(does, kinds[0], ...t));
  for (const hiddenIds of HIDDEN(kinds))
    for (const guess of [false, true]) {
      const hidden = hiddenMatches(kinds, hiddenIds, guess, ...t);
      said.push(hidden && hidden.sentence, hidden && hidden.button);
    }
  return said;
};
// The site's chips as its table in Search.jsx has them: the words of each
// through the lookup, by the words e2e/count-chips.site.mjs gives it.
const SAID = chips.kinds.map((kind) => ({
  ...kind,
  says: (t) => ({
    counted: (count) => t.plural(count, `{count} ${kind.one}`, `{count} ${kind.many}`),
    many: t(kind.many),
    tip: kind.tip && t(kind.tip),
  }),
}));

test("the count chips say in English, letter for letter, what they said before they were looked up", () => {
  // The rules as they stood in kinds.mjs: the plural by the count being
  // one, the list joined by hand, and the first letter after the colon
  // made small.
  const listed = (words) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
  const tip = (does, kind) => {
    const name = kind.tip || kind.many;
    return { only: `Show only ${name}`, add: `Also show ${name}`, hide: `Hide ${name}` }[does] || "Show all again";
  };
  const before = {
    shownSentence: (kinds, selection) => {
      if (allShown(selection)) return "";
      const shown = kinds.filter((kind) => selection[kind.key]).map((kind) => kind.many);
      return shown.length ? `Showing only ${listed(shown)}.` : "Nothing is shown.";
    },
    clickSays: tip,
    chipName: (kind, count, selection) => {
      const says = tip(clickDoes(selection, kind.key), kind);
      return `${count} ${count === 1 ? kind.one : kind.many}${selection[kind.key] ? "" : ", hidden"}: ${says[0].toLowerCase()}${says.slice(1)}`;
    },
    hiddenMatches: (kinds, hiddenIds, guess) => {
      const holding = kinds.filter((kind) => (hiddenIds[kind.key] || []).length);
      if (!holding.length) return null;
      const one = holding.reduce((sum, kind) => sum + hiddenIds[kind.key].length, 0) === 1;
      const count = holding.reduce((sum, kind) => sum + hiddenIds[kind.key].length, 0);
      return {
        sentence: guess ? `Nothing matches. The closest ${one ? "name is" : "names are"} hidden.` : `${count} ${one ? "match is" : "matches are"} hidden.`,
        button: `Show ${listed(holding.map((kind) => kind.many))}`,
      };
    },
  };
  const saidBefore = (kinds) => {
    const said = [];
    for (const selection of selections(kinds.map((kind) => kind.key))) {
      said.push(before.shownSentence(kinds, selection));
      for (const kind of kinds) {
        said.push(before.clickSays(clickDoes(selection, kind.key), kind));
        for (const count of [0, 1, 2, 7]) said.push(before.chipName(kind, count, selection));
      }
    }
    for (const does of ["only", "add", "hide", "all"]) said.push(before.clickSays(does, kinds[0]));
    for (const hiddenIds of HIDDEN(kinds))
      for (const guess of [false, true]) {
        const hidden = before.hiddenMatches(kinds, hiddenIds, guess);
        said.push(hidden && hidden.sentence, hidden && hidden.button);
      }
    return said;
  };
  const english = saidBefore(chips.kinds);
  assert.ok(english.length > 100 && english.every((text) => text === null || typeof text === "string"));
  // With the kinds' words taken from `one`, `many` and `tip`, and through the lookup.
  assert.deepEqual(allSaid(chips.kinds, []), english);
  assert.deepEqual(allSaid(SAID, []), english);
  assert.deepEqual(allSaid(SAID, [translator(null)]), english);
  for (let length = 0; length <= chips.kinds.length; length++) {
    const words = chips.kinds.slice(0, length).map((kind) => kind.many);
    assert.equal(listWords(words), listed(words));
  }
});

test("in another language the count chips say everything in it, each sentence as one text", () => {
  // The made-up language of the browser tests: every text of the lookup in
  // wide letters. A word that did not go through the lookup keeps its own.
  const t = translator(languageFile());
  const english = allSaid(SAID, []);
  assert.deepEqual(
    allSaid(SAID, [t]),
    english.map((text) => text && madeUp(text))
  );
  // The words are whole texts, so a language orders each its own way, counts
  // by its own forms and joins a list by its own rule.
  const [first, second] = chips.kinds;
  const german = translator({
    language: "de",
    texts: {
      "{counted}, hidden: also show {kinds}": "{kinds} auch zeigen ({counted}, ausgeblendet)",
      [`{count} ${first.many}`]: { one: "{count} Erste", other: "{count} Ersten" },
      [first.tip || first.many]: "die Ersten",
      [first.many]: "die Ersten",
      [second.many]: "die Zweiten",
      "Showing only {kinds}.": "Nur {kinds} werden gezeigt.",
      "{count} matches are hidden.": { one: "{count} Treffer ist ausgeblendet.", other: "{count} Treffer sind ausgeblendet." },
      "Show {kinds}": "{kinds} zeigen",
    },
  });
  const onlySecond = Object.fromEntries(chips.kinds.map((kind) => [kind.key, kind === second]));
  assert.equal(chipName(SAID[0], 1, onlySecond, german), "die Ersten auch zeigen (1 Erste, ausgeblendet)");
  assert.equal(chipName(SAID[0], 4, onlySecond, german), "die Ersten auch zeigen (4 Ersten, ausgeblendet)");
  const firstTwo = Object.fromEntries(chips.kinds.map((kind) => [kind.key, kind === first || kind === second]));
  assert.equal(shownSentence(SAID, firstTwo, german), "Nur die Ersten und die Zweiten werden gezeigt.");
  assert.deepEqual(hiddenMatches(SAID, { [first.key]: [1], [second.key]: [2] }, false, german), {
    sentence: "2 Treffer sind ausgeblendet.",
    button: "die Ersten und die Zweiten zeigen",
    kinds: [first.key, second.key],
  });
});

test("each count chip's table says its kind through the lookup, in the words it names", () => {
  // `one`, `many` and `tip` say in English what `says` looks up
  // (src/kinds/kinds.mjs); test/count-chips.test.mjs holds the first three
  // against what the browser test expects.
  const search = read("src/search/Search.jsx");
  for (const kind of chips.kinds) {
    assert.ok(search.includes(`t.plural(count, "{count} ${kind.one}", "{count} ${kind.many}")`), `Search.jsx: the count of ${kind.many}`);
    assert.ok(search.includes(`many: t("${kind.many}")`), `Search.jsx: many: t("${kind.many}")`);
    if (kind.tip) assert.ok(search.includes(`tip: t("${kind.tip}")`), `Search.jsx: tip: t("${kind.tip}")`);
  }
  assert.equal(search.match(/\bsays: \(t\) =>/g)?.length, chips.kinds.length, "every chip has its words");
  // And no word about the chips is put together outside the lookup.
  for (const path of ["src/kinds/kinds.mjs", "src/kinds/Kinds.jsx"]) {
    const code = read(path).replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    assert.doesNotMatch(code, /=== 1\b|toLowerCase|toUpperCase|\.join\(", "\)| and \$\{/, path);
  }
});

// ---- The places that read English as a pattern

test("a name in a script without capitals can be guessed from a misspelling", () => {
  const names = nameSuggester([
    { id: 1, name: "火焰巨龍守護者" },
    { id: 2, name: "มังกรไฟ" },
    { id: 3, name: "تنين النار" },
    { id: 4, name: "Огненный дракон" },
    { id: 5, name: "１２３４" },
    { id: 6, name: "→→→→" },
    { id: 7, name: "🐉🐉🐉🐉" },
    { id: 8, name: "。。。。" },
    { id: 9, name: "1234" },
  ]);
  const guessed = (query) => names.suggest(query, 3).map((guess) => guess.id);
  assert.deepEqual(guessed("火焰巨龍守護"), [1]);
  assert.deepEqual(guessed("มังกรไf"), [2]);
  assert.deepEqual(guessed("تنين الناز"), [3]);
  assert.deepEqual(guessed("огненый дракон"), [4]);
  // A text with no letter is not a misspelt name, in any script: digits,
  // signs, pictures and punctuation find nothing, although a name is equal.
  for (const query of ["１２３４", "→→→→", "🐉🐉🐉🐉", "。。。。", "1234", "????"]) assert.deepEqual(guessed(query), [], query);
});

if (site === "finsearch") {
  const { abilityPieces, isRow } = await import(url("src/card/abilityText.mjs"));
  const cards = readJson("src/assets/cards.json");

  // The pattern Card.jsx had for a run of text: the letters of English.
  const ROW = "\\[(?:[^\\[\\]]+)](?:\\s*\\+\\s*\\[[^\\[\\]]+])+";
  const ENGLISH_PIECE = "\\d+ ?\\[Wave\\]|[a-zA-Z0-9 ()\\+,:']+|\\[[\\w-]+\\]";
  const asBefore = (text, matchRows = true) =>
    text.split(new RegExp(matchRows ? `(${ROW}|${ENGLISH_PIECE})` : `(${ENGLISH_PIECE})`, "gi")).filter((piece) => piece && piece.trim());

  // This holds the new cut against the old one, to show that the change of
  // pattern changed no card. The old pattern knew the letters of English and
  // ( ) + , : ' only. A later card whose ability holds another sign (a full
  // stop, a hyphen, a slash) is cut whole by the new pattern and into bits
  // by the old one: when this test fails on such a card and the page shows
  // the ability right, the test has done its work and can go, with ROW,
  // ENGLISH_PIECE and asBefore.
  test("every English ability is cut into the pieces it was cut into before", () => {
    const abilities = cards.map((card) => card.ability).filter(Boolean);
    assert.ok(abilities.length > 200);
    for (const ability of abilities) {
      assert.deepEqual(abilityPieces(ability), asBefore(ability), ability);
      for (const piece of abilityPieces(ability)) {
        assert.equal(isRow(piece), !!piece.match(ROW), piece);
        if (isRow(piece)) assert.deepEqual(abilityPieces(piece, false), asBefore(piece, false), piece);
      }
    }
  });

  test("the text of an ability stays whole in any script", () => {
    assert.deepEqual(abilityPieces("3 [Wave] wenn keine Marker auf diesem Fisch liegen."), ["3 [Wave]", " wenn keine Marker auf diesem Fisch liegen."]);
    assert.deepEqual(abilityPieces("[Discard] außerdem, wenn [BlueCoral] hier: [DrawCard]"), ["[Discard]", " außerdem, wenn ", "[BlueCoral]", " hier: ", "[DrawCard]"]);
    assert.deepEqual(abilityPieces("[FishEgg][ArrowDown][Predator] 各1枚"), ["[FishEgg]", "[ArrowDown]", "[Predator]", " 各1枚"]);
    assert.deepEqual(abilityPieces("[FishEgg] + [YoungFish] — все игроки"), ["[FishEgg] + [YoungFish]", " — все игроки"]);
    // The English pattern broke such a text at every letter it did not know.
    assert.notDeepEqual(asBefore("[Discard] außerdem, wenn"), abilityPieces("[Discard] außerdem, wenn"));
  });
}
