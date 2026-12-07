// The site's languages and the visitor's own: what the list of languages
// says of each, which of them a browser asks for, what the picker lists,
// and what a first visit is shown. Pure functions with no React and no
// browser, so `npm run test:data` can test them in Node;
// src/i18n/visitor.js keeps the visitor's choice and
// src/i18n/LanguagePicker.jsx draws the picker. The same file in
// wyrmsearch, finsearch and expeditions (test/i18n.test.mjs pins its
// checksum).
//
// The list, `i18n/languages.js` (README, "Languages"), has an entry for
// each language besides English:
//   code     as the address names it, and the name of its file
//   name     the language's name in the language itself
//   english  its English name
//   dir      "rtl" for a language written right to left
//   rulings  whether it has a rulings file
//   state    "shipped", or "listed" for a language that is only partly
//            there: it is in the picker with a tag and is never shown or
//            offered by itself
//   edition  the printed edition its texts come from, where there is one
//   read     who read a sample of it and when, where somebody has
//   offer    the one sentence that offers it to a visitor whose browser
//            asks for it, in the language itself
// A language with `edition` or `read` is shown by itself to a visitor
// whose browser asks for it; any other shipped language is offered in one
// line while the page stays English.
import { ENGLISH, languageCode } from "./i18n.mjs";

/** The name of the page's line that says the site has languages besides
 * English (`<meta name="site-languages" content="on" />` in
 * public/index.html). Without it the site is English only: the list is not
 * asked for, no picker is drawn, the browser's languages are not looked at
 * and nothing is kept for a language. */
export const SWITCH = "site-languages";

const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** English as the picker lists it. It is in no list: every site has it. */
export const ENGLISH_ENTRY = Object.freeze({
  code: ENGLISH,
  tag: ENGLISH,
  name: "English",
  english: "English",
  dir: "ltr",
  partly: false,
  followed: false,
  offer: null,
});

/** The list as the site uses it: an entry for each language with a code,
 * each once, without English. */
export function listOf(raw) {
  const seen = new Set([ENGLISH]);
  const list = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    const code = languageCode(entry?.code);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const name = text(entry.name) || String(entry.code).trim();
    const shipped = entry.state === "shipped";
    list.push({
      code,
      // As the list writes it ("zh-Hans"), for `lang` on the language's name.
      tag: String(entry.code).trim(),
      name,
      english: text(entry.english) || name,
      dir: entry.dir === "rtl" ? "rtl" : "ltr",
      partly: !shipped,
      followed: shipped && !!(text(entry.edition) || text(entry.read)),
      offer: text(entry.offer),
    });
  }
  return list;
}

/** The entry of `code` in `list`; English's own for English. */
export const entryOf = (list, code) => (code === ENGLISH ? ENGLISH_ENTRY : list.find((entry) => entry.code === code) || null);

// Chinese is asked for by script or by region: Taiwan, Hong Kong and Macao
// write the traditional script.
const chinese = (parts) =>
  parts.includes("hant") ? "zh-hant" : parts.includes("hans") ? "zh-hans" : parts.some((part) => ["tw", "hk", "mo"].includes(part)) ? "zh-hant" : "zh-hans";

/** The languages a browser asks for (`navigator.languages`) that the site
 * has, as codes in the browser's order, English among them where the
 * browser names it. A tag is matched whole, then by its first part;
 * Chinese by script or region; Norwegian Bokmål and "no" are one. */
export function ofBrowser(wanted, list) {
  const has = (code) => list.some((entry) => entry.code === code);
  const found = [];
  for (const raw of Array.isArray(wanted) ? wanted : []) {
    const tag = String(raw ?? "").trim().toLowerCase();
    const [first, ...rest] = tag.split("-");
    let code = null;
    if (first === ENGLISH) code = ENGLISH;
    else if (has(tag)) code = tag;
    else if (first === "zh" && has(chinese(rest))) code = chinese(rest);
    else if ((first === "nb" || first === "no") && (has("nb") || has("no"))) code = has("nb") ? "nb" : "no";
    else if (has(first)) code = first;
    if (code && !found.includes(code)) found.push(code);
  }
  return found;
}

/**
 * What the site knows of a visitor.
 * @param list      the site's languages (listOf)
 * @param browser   `navigator.languages`
 * @param answered  whether the question about analytics has an answer
 * @param stored    what is kept as the visitor's choice; it counts only
 *                  once the question is answered and while the site has it
 * @returns `chosen`: the visitor's choice, if one is kept; `followed`: the
 *   language the site shows by itself for this browser, if any; `offered`:
 *   the entry of the language it offers instead; `own`: the language a
 *   plain address is shown in (the choice, else the followed language,
 *   else English).
 */
export function visitorOf({ list, browser, answered, stored }) {
  const chosen = answered && stored && entryOf(list, stored) ? stored : null;
  // The first of the browser's languages that is English or has shipped.
  const first = ofBrowser(browser, list)
    .map((code) => entryOf(list, code))
    .find((entry) => !entry.partly);
  const followed = first && first.followed ? first.code : null;
  const offered = first && first.code !== ENGLISH && !first.followed ? first : null;
  return { chosen, followed, offered, own: chosen || followed || ENGLISH };
}

/**
 * The one line of a first visit, or null. `shown`: the page is in the
 * browser's language by itself, and the line says so and offers English.
 * `offered`: the page is English and the line offers the browser's
 * language. There is none once the visitor has chosen, and none when the
 * address names the language (`named`): then somebody chose.
 */
export function firstVisit({ list, visitor, language, named }) {
  if (visitor.chosen || named) return null;
  if (visitor.followed && language === visitor.followed) return { kind: "shown", entry: entryOf(list, language) };
  if (visitor.offered && language === ENGLISH) return { kind: "offered", entry: visitor.offered };
  return null;
}

/** "Your languages", the picker's first group: the one in use, the
 * browser's languages the site has, and English, always. */
export function yours(current, browser, list) {
  const codes = [];
  for (const code of [current, ...ofBrowser(browser, list), ENGLISH]) if (entryOf(list, code) && !codes.includes(code)) codes.push(code);
  return codes.map((code) => entryOf(list, code));
}

// By the root collation, which keeps each script together whatever the
// page's language is.
let collator;
const byName = (a, b) => {
  try {
    collator = collator || new Intl.Collator("und");
    return collator.compare(a.name, b.name);
  } catch {
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  }
};

/** Every language of the site, English among them, by their own names. */
export const allByName = (list) => [ENGLISH_ENTRY, ...list].sort(byName);

/** The entries of `entries` that `find` finds: in the language's own name,
 * in its English name, or at the start of its code. All of them for an
 * empty text. */
export function found(entries, find) {
  const wanted = String(find ?? "").trim().toLowerCase();
  if (!wanted) return entries;
  return entries.filter(
    (entry) => entry.name.toLowerCase().includes(wanted) || entry.english.toLowerCase().includes(wanted) || entry.code.startsWith(wanted)
  );
}
