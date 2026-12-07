// The language the page is shown in. English needs nothing: it is what the
// code says. Any other language is asked for when the address names it
// (`?lang=…`, see i18n.mjs and "Languages" in README): first the list of
// the site's languages, `i18n/languages.js`, then the language's own file,
// `i18n/<code>.js`. The page stays as it is until the file is there, then
// every text is drawn again in that language. A site without languages
// ships the empty list, so a link that names one shows English.
//
// Which language a view names when the address names none is the
// visitor's own (src/i18n/visitor.js): their choice, else the browser's
// where the site follows it, else English.
//
// The page's title is left alone on purpose: Google's tag reads it, so it
// is the same in every language (README, "Languages").
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { useEffect, useSyncExternalStore } from "react";
import { ENGLISH, languageCode, translator } from "./i18n.mjs";

const english = { code: ENGLISH, file: null, hasRulings: false, rulings: null };
// What is shown now, and what was asked for last.
let state = english;
let wanted = ENGLISH;
const listeners = new Set();

// files.js is a part of its own; see there.
const fetchFile = (name) => import("./files").then((module) => module.default(name));

let list = null;
const languages = () => {
  list = list || fetchFile("languages");
  // A list that did not arrive is asked for again the next time.
  list.catch(() => (list = null));
  return list;
};

/** The list of the site's languages, `i18n/languages.js`, as it is written
 * there. It is asked for once; src/i18n/visitor.js asks when the page
 * loads, on a site whose page says that it has languages. */
export const siteLanguages = languages;

function show(next) {
  state = next;
  const t = translator(state.file);
  const root = document.documentElement;
  root.lang = t.language;
  if (state.file) root.dir = t.dir;
  else root.removeAttribute("dir");
  listeners.forEach((fn) => fn());
}

/** Asks for the page in `code`. English is shown at once; another language
 * when its file has arrived. `onUnknown` is called when the site has no
 * such language. When a file does not arrive the page stays as it is, and
 * the next visit asks again. */
export function showLanguage(code, onUnknown) {
  wanted = code;
  if (code === state.code) return;
  if (code === ENGLISH) {
    show(english);
    return;
  }
  languages()
    .then((all) => {
      const entry = all.find((language) => languageCode(language.code) === code);
      return entry ? fetchFile(code).then((file) => ({ entry, file })) : null;
    })
    .then(
      (found) => {
        // Another language was asked for meanwhile.
        if (wanted !== code || state.code === code) return;
        if (found) show({ code, file: found.file, hasRulings: !!found.entry.rulings, rulings: null });
        else if (onUnknown) onUnknown();
      },
      () => {}
    );
}

// The rulings of a language are a file of their own, `i18n/<code>.rulings.js`
// (ruling id -> text), asked for when rulings are first shown.
function wantRulings() {
  const { code, file, hasRulings, rulings } = state;
  if (!file || !hasRulings || rulings) return;
  fetchFile(`${code}.rulings`).then(
    (texts) => {
      if (state.code === code && !state.rulings) show({ ...state, rulings: texts });
    },
    () => {}
  );
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getState = () => state;

/** What is shown now: `code`, and the language's `file` (null for English). */
export const useLanguage = () => useSyncExternalStore(subscribe, getState);

/** The lookup for the language shown; the component is drawn again when
 * the language changes. */
export const useT = () => translator(useLanguage().file);

/** For a list of rulings: a function from a ruling to its text in the
 * language shown, the English text where the language has none. */
export function useRulingText() {
  const { code, rulings } = useLanguage();
  useEffect(wantRulings, [code]);
  return (ruling) => (typeof rulings?.[ruling.id] === "string" ? rulings[ruling.id] : ruling.text);
}
