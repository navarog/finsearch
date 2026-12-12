// Choosing a language (src/i18n/languages.mjs, visitor.js, README
// "Languages"): which of the site's languages a browser asks for, what a
// visitor is shown on a first visit, what the picker lists, how the
// address is written for a visitor, and that the site ships the languages
// its own file names (e2e/languages.site.mjs), a file for each, and nothing
// of the tests' made-up ones. Run with `npm run test:data`;
// e2e/language-choice.spec.mjs tries the same in a browser, with made-up
// languages.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGLISH, languageCode } from "../src/i18n/i18n.mjs";
import { ENGLISH_ENTRY, SWITCH, allByName, entryOf, firstVisit, found, listOf, ofBrowser, visitorOf, yours } from "../src/i18n/languages.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";
import { CODE, PARTLY, UNREAD, languageList } from "../e2e/made-up-language.mjs";
import ships from "../e2e/languages.site.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const site = JSON.parse(read("package.json")).name;

// Where each site writes and reads the view in the address.
const ADDRESS = {
  wyrmsearch: "src/search/address.mjs",
  finsearch: "src/search/filters.mjs",
  expeditions: "src/search/address.mjs",
};
const address = await import(url(ADDRESS[site]));

// A list as a site with languages would write it.
const RAW = [
  { code: "de", name: "Deutsch", english: "German", state: "shipped", edition: "Feuerland Spiele, 2024" },
  { code: "fr", name: "Français", english: "French", state: "shipped", read: "a reader, May 2027" },
  { code: "ar", name: "العربية", english: "Arabic", dir: "rtl", state: "shipped", offer: "هذا الموقع متاح أيضًا بالعربية، كترجمة آلية." },
  { code: "nb", name: "Norsk bokmål", english: "Norwegian Bokmål", state: "shipped" },
  { code: "zh-Hans", name: "简体中文", english: "Chinese (Simplified)", state: "shipped" },
  { code: "zh-Hant", name: "繁體中文", english: "Chinese (Traditional)", state: "shipped" },
  { code: "pt-BR", name: "Português (Brasil)", english: "Portuguese (Brazil)", state: "shipped", rulings: true },
  { code: "th", name: "ไทย", english: "Thai", state: "listed" },
  { code: "sw", name: "Kiswahili", english: "Swahili" },
];
const LIST = listOf(RAW);
const codes = (entries) => entries.map((entry) => entry.code);

// ---- The list

test("the list is read entry by entry: a code, the two names, the direction, and whether the site follows a browser to it", () => {
  assert.deepEqual(codes(LIST), ["de", "fr", "ar", "nb", "zh-hans", "zh-hant", "pt-br", "th", "sw"]);
  assert.deepEqual(entryOf(LIST, "de"), { code: "de", tag: "de", name: "Deutsch", english: "German", dir: "ltr", partly: false, followed: true, offer: null });
  // Read by somebody counts like a printed edition; shipped alone does not.
  assert.deepEqual([entryOf(LIST, "fr").followed, entryOf(LIST, "ar").followed], [true, false]);
  assert.deepEqual([entryOf(LIST, "ar").dir, entryOf(LIST, "ar").offer], ["rtl", RAW[2].offer]);
  // The code as the address has it, the tag as the list writes it.
  assert.deepEqual([entryOf(LIST, "zh-hans").code, entryOf(LIST, "zh-hans").tag], ["zh-hans", "zh-Hans"]);
  // "listed", and no state at all, is partly there: never followed.
  for (const code of ["th", "sw"]) assert.deepEqual([entryOf(LIST, code).partly, entryOf(LIST, code).followed], [true, false], code);
  assert.equal(listOf([{ code: "th", state: "listed", read: "somebody" }])[0].followed, false);
  // English is every site's and is in no list; an entry without a code, or a second one with the same, is none.
  assert.deepEqual(codes(listOf([{ code: "en" }, { code: "EN" }, { name: "nameless" }, { code: "--" }, null, "de", { code: "de" }, { code: "DE", name: "again" }])), ["de"]);
  assert.deepEqual(listOf([{ code: "de" }])[0], { code: "de", tag: "de", name: "de", english: "de", dir: "ltr", partly: true, followed: false, offer: null });
  for (const not of [undefined, null, {}, "de", 5]) assert.deepEqual(listOf(not), []);
  assert.equal(entryOf(LIST, ENGLISH), ENGLISH_ENTRY);
  assert.equal(entryOf(LIST, "xx"), null);
  assert.deepEqual([ENGLISH_ENTRY.name, ENGLISH_ENTRY.english, ENGLISH_ENTRY.partly, ENGLISH_ENTRY.followed], ["English", "English", false, false]);
});

// ---- What a browser asks for

test("a browser's language is matched whole, then by its first part", () => {
  assert.deepEqual(ofBrowser(["de"], LIST), ["de"]);
  assert.deepEqual(ofBrowser(["de-AT"], LIST), ["de"]);
  assert.deepEqual(ofBrowser(["DE-at", "fr-CA"], LIST), ["de", "fr"]);
  assert.deepEqual(ofBrowser(["pt-BR"], LIST), ["pt-br"]);
  // The first part of what the browser asks for, not of what the site has.
  assert.deepEqual(ofBrowser(["pt-PT", "pt"], LIST), []);
  // In the browser's order, each once, English among them.
  assert.deepEqual(ofBrowser(["fr-FR", "fr", "en-US", "en", "de"], LIST), ["fr", "en", "de"]);
  assert.deepEqual(ofBrowser(["xx", "yy-ZZ", "", null, undefined, 5], LIST), []);
  for (const not of [undefined, null, "de", {}]) assert.deepEqual(ofBrowser(not, LIST), []);
});

test("Chinese is matched by script, or by region where no script is named", () => {
  for (const [tag, code] of [
    ["zh-Hans", "zh-hans"],
    ["zh-Hant", "zh-hant"],
    ["zh-CN", "zh-hans"],
    ["zh-SG", "zh-hans"],
    ["zh", "zh-hans"],
    ["zh-TW", "zh-hant"],
    ["zh-HK", "zh-hant"],
    ["zh-MO", "zh-hant"],
    ["zh-Hant-TW", "zh-hant"],
    ["zh-Hans-HK", "zh-hans"],
    ["zh-Hant-CN", "zh-hant"],
  ])
    assert.deepEqual(ofBrowser([tag], LIST), [code], tag);
  // A site with one of the two scripts does not show it to a reader of the other.
  const simplified = LIST.filter((entry) => entry.code !== "zh-hant");
  assert.deepEqual(ofBrowser(["zh-TW", "de"], simplified), ["de"]);
  assert.deepEqual(ofBrowser(["zh-CN"], simplified), ["zh-hans"]);
  // A site that lists Chinese without a script has it for every reader of Chinese.
  assert.deepEqual(ofBrowser(["zh-TW"], listOf([{ code: "zh" }])), ["zh"]);
});

test("Norwegian Bokmål and plain Norwegian are one", () => {
  for (const tag of ["nb", "nb-NO", "no", "no-NO"]) assert.deepEqual(ofBrowser([tag], LIST), ["nb"], tag);
  for (const tag of ["nb", "no-NO"]) assert.deepEqual(ofBrowser([tag], listOf([{ code: "no" }])), ["no"], tag);
  assert.deepEqual(ofBrowser(["nn"], LIST), []);
});

// ---- The visitor

const visitor = (browser, more = {}) => visitorOf({ list: LIST, browser, stored: null, ...more });

test("without a choice the visitor's own language is the browser's where a printed edition or a reader stands behind it, else English", () => {
  assert.deepEqual(visitor(["de-DE", "en"]), { chosen: null, followed: "de", offered: null, own: "de" });
  assert.deepEqual(visitor(["fr"]), { chosen: null, followed: "fr", offered: null, own: "fr" });
  // Shipped and unread: offered, and the page stays English.
  assert.deepEqual(visitor(["ar-EG", "de"]), { chosen: null, followed: null, offered: entryOf(LIST, "ar"), own: ENGLISH });
  // A browser set to English first is English, whatever comes after.
  assert.deepEqual(visitor(["en-GB", "de"]), { chosen: null, followed: null, offered: null, own: ENGLISH });
  assert.deepEqual(visitor(["xx"]), { chosen: null, followed: null, offered: null, own: ENGLISH });
  assert.deepEqual(visitor([]), { chosen: null, followed: null, offered: null, own: ENGLISH });
  // A language that is partly there is never shown or offered by itself: the next one counts.
  assert.deepEqual(visitor(["th"]), { chosen: null, followed: null, offered: null, own: ENGLISH });
  assert.deepEqual(visitor(["th", "sw", "de"]).own, "de");
  assert.deepEqual(visitor(["th", "ar"]).offered, entryOf(LIST, "ar"));
});

test("a kept choice counts from the start, and only while the site has the language", () => {
  assert.deepEqual(visitor(["de"], { stored: "fr" }), { chosen: "fr", followed: "de", offered: null, own: "fr" });
  // English is a choice like any other.
  assert.deepEqual(visitor(["de"], { stored: ENGLISH }), { chosen: ENGLISH, followed: "de", offered: null, own: ENGLISH });
  // A language that is partly there can be chosen.
  assert.equal(visitor(["de"], { stored: "th" }).own, "th");
  for (const stored of ["xx", "", null, undefined]) assert.deepEqual(visitor(["de"], { stored }), visitor(["de"]), String(stored));
  // Nothing else decides it: whatever more the caller hands over is not looked at.
  assert.deepEqual(visitorOf({ list: LIST, browser: ["de"], stored: "fr", answered: false }), visitor(["de"], { stored: "fr" }));
});

// ---- A first visit

test("a first visit gets one line where the site did something with the browser's language, and none after a choice", () => {
  const line = (browser, language, more = {}) => firstVisit({ list: LIST, visitor: visitor(browser, more.visitor), language, named: more.named ?? null });
  // Shown by itself.
  assert.deepEqual(line(["de"], "de"), { kind: "shown", entry: entryOf(LIST, "de") });
  // Offered, while the page is English.
  assert.deepEqual(line(["ar"], ENGLISH), { kind: "offered", entry: entryOf(LIST, "ar") });
  // A browser set to English, or to a language the site lacks or has only in part: none.
  for (const browser of [["en"], ["xx"], ["th"], []]) assert.equal(line(browser, ENGLISH), null, browser.join());
  // The address names the language: somebody chose. Also when it names the browser's own.
  assert.equal(line(["de"], "de", { named: "de" }), null);
  assert.equal(line(["de"], ENGLISH, { named: ENGLISH }), null);
  assert.equal(line(["ar"], ENGLISH, { named: ENGLISH }), null);
  // A kept choice: none, whatever it is.
  for (const stored of ["de", ENGLISH, "fr"]) assert.equal(line(["de"], stored, { visitor: { stored } }), null, stored);
  // The page is in another language than the one the line would speak of (a link with a search text is English).
  assert.equal(line(["de"], ENGLISH), null);
  assert.equal(line(["ar"], "fr"), null);
});

// ---- The picker

test("the picker lists your languages first: the one in use, the browser's that the site has, and English", () => {
  assert.deepEqual(codes(yours("de", ["fr-FR", "en", "ar"], LIST)), ["de", "fr", "en", "ar"]);
  assert.deepEqual(codes(yours(ENGLISH, ["xx"], LIST)), [ENGLISH]);
  assert.deepEqual(codes(yours("th", ["de", "th"], LIST)), ["th", "de", ENGLISH]);
  // English is always there, once, and a language the site lacks never is.
  assert.deepEqual(codes(yours("xx", ["de"], LIST)), ["de", ENGLISH]);
  assert.deepEqual(codes(yours(ENGLISH, ["en-US", "en"], [])), [ENGLISH]);
});

test("then every language by its own name, in the order of the root collation, English among them", () => {
  const all = allByName(LIST);
  assert.equal(all.length, LIST.length + 1);
  assert.ok(all.includes(ENGLISH_ENTRY));
  const collator = new Intl.Collator("und");
  const names = all.map((entry) => entry.name);
  assert.deepEqual(names, [...names].sort(collator.compare));
  // The Latin names stand together and in the letters' order, before every other script.
  assert.deepEqual(names.slice(0, 6), ["Deutsch", "English", "Français", "Kiswahili", "Norsk bokmål", "Português (Brasil)"]);
  // The list itself is left as it was.
  assert.deepEqual(codes(LIST).slice(0, 2), ["de", "fr"]);
});

test("the search field finds a language by its own name, its English name or the start of its code", () => {
  const all = allByName(LIST);
  const find = (text) => codes(found(all, text));
  assert.deepEqual(find("deu"), ["de"]);
  assert.deepEqual(find("GERMAN"), ["de"]);
  assert.deepEqual(find(" fr "), ["fr"]);
  assert.deepEqual(find("zh"), ["zh-hans", "zh-hant"]);
  assert.deepEqual(find("中文"), ["zh-hans", "zh-hant"]);
  assert.deepEqual(find("العربية"), ["ar"]);
  // The code from its start only: "r" is in "ar", and finds what has an r in a name.
  assert.ok(!find("hans").length && find("chinese").length === 2);
  assert.deepEqual(find("no such"), []);
  for (const empty of ["", "  ", null, undefined]) assert.equal(found(all, empty), all);
  // With the tests' own list: "po" leaves Polish and Portuguese.
  assert.deepEqual(found(allByName(listOf(languageList({ more: 70 }))), "po").map((entry) => entry.name), ["Polski", "Português"]);
  assert.equal(allByName(listOf(languageList({ more: 70 }))).length, 74);
});

// ---- The address, written for a visitor

const view = (changes) => ({ ...address.defaultQuery(), ...changes });
const lang = (query, visitor) => new URLSearchParams(address.toSearchParams(query, visitor)).get("lang");

test("the address names the language where this visitor would read it as another without it", () => {
  // Nobody's own language but English, as before there was a choice.
  assert.equal(lang(view({ language: ENGLISH })), null);
  assert.equal(lang(view({ language: "de" })), "de");
  // A visitor whose own language is German.
  const german = { own: "de", keep: null };
  assert.equal(lang(view({ language: "de" }), german), null);
  assert.equal(lang(view({ language: ENGLISH }), german), ENGLISH);
  assert.equal(lang(view({ language: "fr" }), german), "fr");
  // With a search text an address is read as English by everybody.
  assert.equal(lang(view({ language: "de", text: "ei" }), german), "de");
  assert.equal(lang(view({ language: ENGLISH, text: "egg" }), german), null);
  // The plain address stays plain for whoever reads it in their own language.
  assert.equal(address.toSearchParams(view({ language: "de" }), german), "");
});

test("a language that is to be kept in the address is named whatever the rule says", () => {
  // A pick that cannot be kept in the browser yet, or what the address came with.
  assert.equal(lang(view({ language: "de" }), { own: "de", keep: "de" }), "de");
  assert.equal(lang(view({ language: ENGLISH }), { own: ENGLISH, keep: ENGLISH }), ENGLISH);
  assert.equal(lang(view({ language: ENGLISH, text: "egg" }), { own: "de", keep: ENGLISH }), ENGLISH);
  // Only while it is the language of the view.
  assert.equal(lang(view({ language: ENGLISH }), { own: ENGLISH, keep: "de" }), null);
  assert.equal(lang(view({ language: "fr" }), { own: "de", keep: ENGLISH }), "fr");
});

test("an address that names no language is read in the visitor's own, and with a search text in English", () => {
  assert.equal(address.fromSearchParams("").language, ENGLISH);
  assert.equal(address.fromSearchParams("", "de").language, "de");
  assert.equal(address.fromSearchParams("?find=egg", "de").language, ENGLISH);
  assert.equal(address.fromSearchParams("?lang=fr", "de").language, "fr");
  assert.equal(address.fromSearchParams("?lang=en", "de").language, ENGLISH);
  assert.equal(address.fromSearchParams("?find=ei&lang=de", "de").language, "de");
  assert.equal(address.fromSearchParams("?lang=--", "de").language, "de");
  // What the address names by itself.
  assert.equal(address.languageNamed("?lang=DE"), "de");
  assert.equal(address.languageNamed("?find=egg"), null);
  assert.equal(address.languageNamed("?lang=--"), null);
  assert.equal(address.languageNamed(""), null);
  // Written and read back, for a visitor.
  for (const own of [ENGLISH, "de"])
    for (const language of [ENGLISH, "de", "fr"])
      for (const text of ["", "egg"]) {
        const written = address.withView("utm_source=bgg", view({ language, text }), { own, keep: null });
        assert.equal(address.fromSearchParams(written, own).language, language, `${own} ${language} ${text}: ${written}`);
        assert.equal(address.withoutView(written), "utm_source=bgg");
      }
});

// ---- The site as it ships

const filesUnder = (folder) =>
  readdirSync(url(folder)).flatMap((name) => (statSync(url(`${folder}/${name}`)).isDirectory() ? filesUnder(`${folder}/${name}`) : [`${folder}/${name}`]));

// What this site ships is in a file of its own, e2e/languages.site.mjs:
// whether its page has the line, and each language's code, state and
// whether it has a rulings file. A site that ships English only says
// `switch: false` and no language there.
test("the site ships the languages its own file names: the list says the same, each has its file, and the page has the line", async () => {
  // The list as a browser reads it: what the file exports.
  const list = (await import(`data:text/javascript,${encodeURIComponent(read("public/i18n/languages.js"))}`)).default;
  assert.ok(Array.isArray(list), "public/i18n/languages.js exports a list");
  assert.deepEqual(
    list.map((entry) => ({ code: entry.code, state: entry.state, rulings: entry.rulings === true })),
    ships.languages,
    "public/i18n/languages.js and e2e/languages.site.mjs say the same of each language: see README, \"Languages\", for what a language needs"
  );
  // Each once, under the code an address names it by and its file is called
  // by, in the order of the codes; never English, which is in no list.
  const codes = ships.languages.map((language) => language.code);
  assert.deepEqual(codes, [...new Set(codes.map(languageCode))].sort());
  assert.deepEqual(codes, listOf(list).map((entry) => entry.code));
  assert.ok(!codes.includes(ENGLISH));
  for (const { code, state } of ships.languages) assert.ok(["shipped", "listed"].includes(state), `${code}: ${state}`);
  // Beside the list there is a file for each language, a rulings file where
  // the list says it has one, and nothing else.
  const files = ["languages.js", ...ships.languages.flatMap(({ code, rulings }) => (rulings ? [`${code}.js`, `${code}.rulings.js`] : [`${code}.js`]))];
  assert.deepEqual(readdirSync(url("public/i18n")).sort(), files.sort());
  // The page's line and the list go together: a site whose page says it
  // has languages asks for the list with every page load.
  const line = new RegExp(`<meta\\s+name="${SWITCH}"\\s+content="on"`).test(read("public/index.html"));
  assert.equal(line, ships.switch, `public/index.html has the line "${SWITCH}" exactly when e2e/languages.site.mjs says so`);
  assert.equal(ships.switch, ships.languages.length > 0, `the page has the line "${SWITCH}" exactly when the list has a language`);
});

test("the page's line is the one the code looks for, and without it nothing of a language is asked, kept or read", () => {
  assert.equal(SWITCH, "site-languages");
  const visitorCode = read("src/i18n/visitor.js");
  assert.match(visitorCode, /export const MORE = document\.querySelector\(`meta\[name="\$\{SWITCH\}"\]`\)\?\.getAttribute\("content"\) === "on";/);
  // The one place the store is read and the one it is written: what is kept
  // is read whenever the visitor is looked at, and a choice is kept when it
  // is made. Nothing is removed, and no other store is touched.
  assert.equal(visitorCode.match(/localStorage\.getItem\(/g).length, 1);
  assert.equal(visitorCode.match(/localStorage\.setItem\(/g).length, 1);
  assert.doesNotMatch(visitorCode, /removeItem|sessionStorage|document\.cookie|indexedDB/);
  assert.match(visitorCode, /visitorOf\(\{ list, browser: wanted, stored: readKept\(\) \}\)/);
  assert.match(visitorCode, /export function chooseLanguage\(code\) \{\s*if \(!MORE \|\| !site\) return;\s*keep\(code\);\s*look\(\);\s*\}/);
  assert.match(visitorCode, /const key = \(\) => `\$\{site\}\.language`;/);
  // Every way in begins with the switch.
  for (const name of ["look", "chooseLanguage"]) assert.match(visitorCode, new RegExp(`function ${name}\\([^)]*\\) \\{\\s*if \\(!MORE \\|\\| !site\\) return;`), name);
  assert.match(visitorCode, /function keepLanguageFor\(siteId\) \{\s*if \(site\) return;\s*site = siteId;\s*if \(!MORE\) return;/);
  // The app says under whose name a choice is kept: its own.
  assert.match(read("src/App.js"), new RegExp(`\\nkeepLanguageFor\\("${site}"\\);\\n`));
});

test("no made-up language of the tests is in what the site ships", () => {
  const madeUp = new RegExp([CODE, UNREAD, PARTLY, "qps-"].join("|"));
  for (const path of [...filesUnder("src"), ...filesUnder("public")]) {
    if (!/\.(js|jsx|mjs|json|html|css|scss)$/.test(path)) continue;
    assert.doesNotMatch(read(path), madeUp, path);
  }
  // No language the site ships has a code of theirs, or any other from the
  // range kept for private use ("qaa" to "qtz").
  for (const { code } of ships.languages) assert.doesNotMatch(code, /^q[a-t][a-z](-|$)/, code);
  // They live in the tests' own folder.
  assert.match(read("e2e/made-up-language.mjs"), madeUp);
  assert.ok(fileURLToPath(url("e2e/made-up-language.mjs")).endsWith(join("e2e", "made-up-language.mjs")));
});

// ---- The words, and what draws them

test("the picker's and the line's words are handed to the lookup, each whole", () => {
  const said = interfaceTexts();
  const files = (wording) => said.texts.find((entry) => entry.text === wording)?.files || [];
  for (const wording of ["Language", "Language: {name}", "Search languages", "Your languages", "All languages", "partly translated"])
    assert.ok(files(wording).includes("src/i18n/LanguagePicker.jsx"), `not handed to the lookup by the picker: ${wording}`);
  for (const wording of ["Shown in {language}, the language of your browser.", "Keep {language}", "This site is also in {language}, as a machine translation."])
    assert.ok(files(wording).includes("src/i18n/FirstVisit.jsx"), `not handed to the lookup by the line: ${wording}`);
  assert.deepEqual(said.problems, []);
});

test("the globe comes from the icon set the site has, and nothing is drawn for the picker or the line", () => {
  const picker = read("src/i18n/LanguagePicker.jsx");
  assert.match(picker, /import LanguageIcon from "@mui\/icons-material\/Language";/);
  for (const path of ["src/i18n/LanguagePicker.jsx", "src/i18n/FirstVisit.jsx"]) assert.doesNotMatch(read(path), /<svg|<path|<canvas|<img/, path);
  assert.doesNotMatch(read("src/i18n/Languages.css"), /url\(|gradient|clip-path|content:\s*"[^"]/, "src/i18n/Languages.css draws a picture");
  // A row of the picker is a button and so is each way of the line: no link holds a language.
  for (const path of ["src/i18n/LanguagePicker.jsx", "src/i18n/FirstVisit.jsx"]) assert.doesNotMatch(read(path), /<a\b|href|hreflang/i, path);
});
