// The visitor's own language: the choice they made, kept in this browser,
// and what the site knows of them without one (src/i18n/languages.mjs has
// the rules). README, "Languages", says the same in words.
//
// A choice is a pick in the picker or a press on a button of the first
// visit's line; "English" is a choice like any other. It is kept in
// localStorage under a key per site, beside the answer to the question
// about analytics, and under that question's rule: nothing is kept, and
// nothing kept is read, until the question has an answer. A pick made
// before the answer is held for this page view (the view writes it into
// the address meanwhile, src/search/useViewInAddress.js) and is kept when
// the answer comes, whichever it is. A language the site showed by itself
// is not a choice and is never kept, and neither is one a link names.
//
// A site whose page does not say that it has languages (SWITCH in
// languages.mjs) does none of this: no list is asked for, the browser's
// languages are not looked at, and nothing is kept or read.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { useEffect, useSyncExternalStore } from "react";
import { getState as analyticsAnswer, subscribe as onAnalyticsAnswer } from "../consent/consent";
import { ENGLISH, languageCode } from "./i18n.mjs";
import { siteLanguages } from "./language";
import { SWITCH, listOf, visitorOf } from "./languages.mjs";

/** Whether the page says the site has languages besides English. */
export const MORE = document.querySelector(`meta[name="${SWITCH}"]`)?.getAttribute("content") === "on";

const NOBODY = Object.freeze({ known: !MORE, list: [], browser: [], chosen: null, followed: null, offered: null, own: ENGLISH, pick: null });

let site = null;
// The site's languages, once the list has arrived; an empty list when it
// did not.
let list = null;
// Whether the page has been drawn once: only then has the question about
// analytics read its stored answer.
let drawn = false;
// A pick of this page view that could not be kept yet.
let pick = null;
// A choice of this page view, for the rest of it when the browser refuses
// to keep anything.
let chosenNow = null;
let state = NOBODY;
const listeners = new Set();

const key = () => `${site}.language`;
const answered = () => analyticsAnswer().choice !== null;

// Only ever called once the question is answered.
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
  const isAnswered = answered();
  // The answer has come: the pick of this page view is kept.
  if (isAnswered && pick) {
    keep(pick);
    pick = null;
  }
  const known = !!list && drawn;
  const wanted = browserLanguages();
  const next = known
    ? { known, list, browser: wanted, pick, ...visitorOf({ list, browser: wanted, answered: isAnswered, stored: isAnswered ? readKept() : null }) }
    : { ...NOBODY, known: false, pick };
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
  onAnalyticsAnswer(look);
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

/** The visitor chose `code`. It is kept at once where the question about
 * analytics is answered, and held for the answer where it is not. */
export function chooseLanguage(code) {
  if (!MORE || !site) return;
  if (answered()) keep(code);
  else pick = code;
  look();
}

/** The pick that is held for the answer is dropped: the visitor went back
 * to a view that does not show it. */
export function dropPick() {
  if (!pick) return;
  pick = null;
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
 * `known`: whether it is known yet (the list has arrived and the page was
 * drawn once), `list`: the site's languages, `browser`: the browser's, and
 * `pick`: a choice that is held until the question about analytics is
 * answered. On a site with no languages besides English it is nobody, for
 * good.
 */
export function useVisitor() {
  const visitor = useSyncExternalStore(subscribe, getState);
  useEffect(() => {
    drawn = true;
    look();
  }, []);
  return visitor;
}
