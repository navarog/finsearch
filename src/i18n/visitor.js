// The visitor's own language: the choice they made, kept in this browser,
// and what the site knows of them without one (src/i18n/languages.mjs has
// the rules). README, "Languages", says the same in words.
//
// A choice is a pick in the picker or a press on a button of the first
// visit's line; "English" is a choice like any other. It is kept in
// localStorage under a key per site (the card searches share one host),
// from the moment the visitor makes it, and what is kept is read each time
// the page loads. The visitor asked for it, so nothing is asked of them
// first. A language the site showed by itself is not a choice and is never
// kept, and neither is one a link names: a first visit without a choice
// writes nothing.
//
// A site whose page does not say that it has languages (SWITCH in
// languages.mjs) does none of this: no list is asked for, the browser's
// languages are not looked at, and nothing is kept or read.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { useSyncExternalStore } from "react";
import { ENGLISH, languageCode } from "./i18n.mjs";
import { siteLanguages } from "./language";
import { SWITCH, listOf, visitorOf } from "./languages.mjs";

/** Whether the page says the site has languages besides English. */
export const MORE = document.querySelector(`meta[name="${SWITCH}"]`)?.getAttribute("content") === "on";

const NOBODY = Object.freeze({ known: !MORE, list: [], browser: [], chosen: null, followed: null, offered: null, own: ENGLISH });

let site = null;
// The site's languages, once the list has arrived; an empty list when it
// did not.
let list = null;
// A choice of this page view, for the rest of it when the browser refuses
// to keep anything.
let chosenNow = null;
let state = NOBODY;
const listeners = new Set();

const key = () => `${site}.language`;

function readKept() {
  if (chosenNow) return chosenNow;
  try {
    return languageCode(window.localStorage.getItem(key()));
  } catch {
    // No storage: never chose.
    return null;
  }
}

function keep(code) {
  chosenNow = code;
  try {
    window.localStorage.setItem(key(), code);
  } catch {
    // Private windows and full storage throw; the choice then lasts this visit.
  }
}

// The browser's languages, read once: the page does not follow a change of
// the browser's settings while it is open.
let browser = null;
const browserLanguages = () => {
  if (!browser) {
    const all = window.navigator.languages;
    browser = Array.isArray(all) && all.length ? [...all] : [window.navigator.language].filter(Boolean);
  }
  return browser;
};

const same = (a, b) => Object.keys(a).every((name) => a[name] === b[name]);

// Works out what is known now, and tells whoever listens when it changed.
function look() {
  if (!MORE || !site) return;
  const known = !!list;
  const wanted = browserLanguages();
  const next = known ? { known, list, browser: wanted, ...visitorOf({ list, browser: wanted, stored: readKept() }) } : { ...NOBODY, known: false };
  if (same(next, state)) return;
  state = next;
  listeners.forEach((fn) => fn());
}

/** Called once by the app, with the site's name: the key the choice is kept
 * under begins with it. */
export function keepLanguageFor(siteId) {
  if (site) return;
  site = siteId;
  if (!MORE) return;
  siteLanguages().then(
    (all) => {
      list = listOf(all);
      look();
    },
    () => {
      // The list did not arrive: English only, for this page view.
      list = [];
      look();
    }
  );
}

/** The visitor chose `code`: it is kept at once. */
export function chooseLanguage(code) {
  if (!MORE || !site) return;
  keep(code);
  look();
}

/** The site's name, as the app gave it: the form for a better translation
 * is this site's (src/i18n/Correction.jsx). */
export const thisSite = () => site;

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getState = () => state;

/**
 * What the site knows of the visitor (see visitorOf in languages.mjs), with
 * `known`: whether it is known yet (the list has arrived), `list`: the
 * site's languages, and `browser`: the browser's. On a site with no
 * languages besides English it is nobody, for good.
 */
export function useVisitor() {
  return useSyncExternalStore(subscribe, getState);
}
