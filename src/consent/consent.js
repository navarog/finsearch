// The visitor's answer to "May we count your visit?", and Google Analytics.
//
// Nothing is requested from Google, and nothing is put in `dataLayer`, until
// the visitor accepts. The answer is kept in localStorage under a key per site
// (the card searches share one origin, navarog.github.io), so no cookie is
// written for it. Like wingsearch's banner, the answer is asked again after
// 180 days. This file is the same in wyrmsearch, finsearch and expeditions
// (test/consent.test.mjs pins it); only the props of <ConsentBanner> differ.

const KEEP_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
export const GTAG_URL = "https://www.googletagmanager.com/gtag/js?id=";

let site = null;
let measurementId = null;
let loaded = false;
// Kept in memory as well, so an answer holds for the rest of the visit when
// the browser refuses to store it.
let state = { choice: null, open: false };
let returnFocusTo = null;
const listeners = new Set();
// Returns the address Google's tag is told the page has; see setPageAddress.
let pageAddress = null;

const storageKey = () => `${site}.analytics-choice`;

function readStored() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey()));
    const fresh = Date.now() - Date.parse(saved?.date) < KEEP_DAYS * DAY_MS;
    if (fresh && (saved.choice === "granted" || saved.choice === "denied")) return saved.choice;
  } catch {
    // No storage, or something unreadable in it: ask.
  }
  return null;
}

function store(choice) {
  try {
    window.localStorage.setItem(storageKey(), JSON.stringify({ choice, date: new Date().toISOString() }));
  } catch {
    // Private windows and full storage throw; the answer then lasts this visit.
  }
}

function set(next) {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
}

/** Google's snippet, as it was in public/index.html, run only after a yes. */
function loadTag() {
  window[`ga-disable-${measurementId}`] = false;
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  // gtag.js runs a dataLayer entry as a command only when it is an
  // `arguments` object, so this must not become a rest parameter.
  window.gtag = function gtag() {
    window.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
  };
  window.gtag("js", new Date());
  if (pageAddress) window.gtag("config", measurementId, { page_location: pageAddress() });
  else window.gtag("config", measurementId);
  const script = document.createElement("script");
  script.async = true;
  script.src = GTAG_URL + measurementId;
  document.head.appendChild(script);
}

/** Removes this site's Google Analytics cookies. `_ga` is shared with the
 * sister sites on navarog.github.io, so it goes only when no other site's
 * `_ga_<id>` cookie is left. */
function deleteCookies() {
  const names = document.cookie.split(";").map((c) => c.split("=")[0].trim());
  const own = `_ga_${measurementId.replace(/^G-/, "")}`;
  const others = names.some((n) => n.startsWith("_ga_") && n !== own);
  const host = window.location.hostname;
  for (const name of names.filter((n) => n === own || (n === "_ga" && !others)))
    for (const domain of ["", `; domain=${host}`, `; domain=.${host}`])
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
}

/** For a site that keeps its view (the search, the filters) in the address.
 * Left alone, Google's tag reads the address bar for every hit it sends, so
 * it would be sent the view too. With a function set here before the tag
 * starts, the tag is given the address that function returns, once, with
 * `config`, and uses it for every hit that names no address of its own. A
 * site that sets none is unchanged. */
export function setPageAddress(fn) {
  pageAddress = fn;
}

/** Called by <ConsentBanner> before its first render: reads the stored
 * answer, so a stored answer never flashes the banner. Has no other effect. */
export function init(siteId, id) {
  if (site) return;
  site = siteId;
  measurementId = id;
  state = { ...state, choice: readStored() };
}

/** Called from <ConsentBanner>'s effect: starts Google Analytics if the
 * visitor accepted on an earlier visit. */
export function startIfGranted() {
  if (state.choice === "granted") loadTag();
}

/** `fromKeyboard`: the answer was given with Enter or Space. The button is
 * then gone, so the focus moves on to the search box instead of falling back
 * to the top of the page. (Not after a tap: it would open a phone's keyboard.) */
export function choose(choice, fromKeyboard = false) {
  store(choice);
  set({ choice, open: false });
  if (choice === "granted") loadTag();
  else {
    // Accepted earlier in this visit: the tag is on the page, and this flag
    // is how Google documents switching it off without a reload.
    window[`ga-disable-${measurementId}`] = true;
    deleteCookies();
  }
  const target = returnFocusTo?.isConnected ? returnFocusTo : fromKeyboard ? document.querySelector(".search-container input") : null;
  returnFocusTo = null;
  target?.focus();
}

/** The footer's "Analytics choice" link: shows the banner again. */
export function openAnalyticsChoice(event) {
  returnFocusTo = event?.currentTarget ?? null;
  set({ open: true });
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getState = () => state;
