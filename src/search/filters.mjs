// Filter, count, sort and URL logic for the search panel. Pure functions
// with no React or FlexSearch, so `npm run test:data` can test them in Node.
//
// Every filter is a list of values that can each be switched on or off. A
// card's values for a filter come from `values(card)`, and `mode` says how the
// switched-on values are matched:
//   "any"  - show the card if it has at least one switched-on value
//            (all values on by default)
//   "pays" - show the card only if every value it has is switched on, so that
//            switching off "Eggs" hides the fish that cost eggs
//            (all values on by default)
//   "all"  - show the card only if it has every switched-on value
//            (all values off by default; used for the tags)
// An entry with no value for a filter (the forage fish have no cost, points,
// ability, tags or coral) is shown only while that filter is at its default,
// so it never slips through a filter it has nothing to do with.
//
// The language is a parameter of the view too (`lang`), read and written by
// the rules in src/i18n/i18n.mjs: it is named only where the address would
// be read as another language without it.

import { ENGLISH, LANG_PARAM, languageCode, languageOf, languageToWrite } from "../i18n/i18n.mjs";

const FORAGE = "forage";
const isForage = (card) => card.group === FORAGE;

export const lengthGroup = (length) =>
  length < 50 ? "small" : length < 150 ? "medium" : "large";

// The resources paid to play a fish. `consuming` is not a resource: it means
// the fish must be played on top of a shorter one, so it has its own chip.
const COST_FIELDS = {
  cards: "cardCost",
  eggs: "eggCost",
  young: "youngCost",
  school: "schoolFishCost",
};

export const totalCost = (card) =>
  isForage(card)
    ? null
    : Object.values(COST_FIELDS).reduce((sum, field) => sum + (card[field] || 0), 0);

const pointsGroup = (points) =>
  points <= 2 ? "1-2" : points <= 4 ? "3-4" : points <= 6 ? "5-6" : "7+";

export const TAGS = ["Bioluminescent", "Camouflage", "Electric", "Predator", "Venomous"];

// Order matters: it is the order of the sections in the panel.
export const FILTERS = [
  {
    key: "group",
    param: "deck",
    mode: "any",
    values: ["main", "starter", "forage"],
    of: (card) => [card.group],
  },
  {
    key: "expansion",
    param: "expansion",
    mode: "any",
    values: ["base", "sr"],
    of: (card) => [card.expansion],
  },
  {
    key: "zones",
    param: "zone",
    mode: "any",
    values: ["sunlight", "twilight", "midnight"],
    of: (card) => ["sunlight", "twilight", "midnight"].filter((zone) => card[zone]),
  },
  {
    key: "length",
    param: "length",
    mode: "any",
    values: ["small", "medium", "large"],
    of: (card) => (card.length == null ? [] : [lengthGroup(card.length)]),
  },
  {
    key: "abilityType",
    param: "ability",
    mode: "any",
    cardsOnly: true,
    values: ["WhenPlayed", "IfActivated", "GameEnd"],
    of: (card) => (card.abilityType ? [card.abilityType] : []),
  },
  {
    key: "cost",
    param: "cost",
    mode: "pays",
    cardsOnly: true,
    values: ["cards", "eggs", "young", "school", "consume", "free"],
    of: (card) => {
      const paid = Object.keys(COST_FIELDS).filter((key) => card[COST_FIELDS[key]] > 0);
      if (card.consuming > 0) paid.push("consume");
      return paid.length ? paid : ["free"];
    },
  },
  {
    key: "points",
    param: "points",
    mode: "any",
    cardsOnly: true,
    values: ["1-2", "3-4", "5-6", "7+"],
    of: (card) => (card.points == null ? [] : [pointsGroup(card.points)]),
  },
  {
    key: "coral",
    param: "coral",
    mode: "any",
    cardsOnly: true,
    values: ["none", "any", "green", "purple", "blue"],
    of: (card) => [card.coralCost ? card.coralCost.split(":")[0] : "none"],
  },
  {
    key: "tags",
    param: "tags",
    mode: "all",
    cardsOnly: true,
    values: TAGS,
    of: (card) => TAGS.filter((tag) => card[tag] > 0),
  },
];

export const SORTS = ["number", "name", "points", "cost", "length"];
export const ORDERS = ["asc", "desc"];

export const valuesOf = (filter, card) =>
  filter.cardsOnly && isForage(card) ? [] : filter.of(card);

const defaultSelection = (filter) =>
  Object.fromEntries(filter.values.map((value) => [value, filter.mode !== "all"]));

export const defaultQuery = () => ({
  text: "",
  ...Object.fromEntries(FILTERS.map((filter) => [filter.key, defaultSelection(filter)])),
  sortBy: "number",
  sortOrder: "asc",
  // The language the page is shown in; see src/i18n/i18n.mjs.
  language: ENGLISH,
});

export const isDefault = (filter, selection) =>
  filter.values.every((value) => !!selection?.[value] === (filter.mode !== "all"));

export const passes = (filter, selection, card) => {
  const has = valuesOf(filter, card);
  if (has.length === 0) return isDefault(filter, selection);
  if (filter.mode === "any") return has.some((value) => selection[value]);
  if (filter.mode === "pays") return has.every((value) => selection[value]);
  return filter.values.every((value) => !selection[value] || has.includes(value));
};

export const matches = (query, card) =>
  FILTERS.every((filter) => passes(filter, query[filter.key], card));

// Counts of the entries in `cards` (the ones on screen) that have each value.
// The deck counts in the header include the forage fish under "forage"; the
// panel counts only cards, as the forage fish are printed on the ocean mat.
export const countValues = (cards) => {
  const counts = Object.fromEntries(
    FILTERS.map((filter) => [filter.key, Object.fromEntries(filter.values.map((v) => [v, 0]))])
  );
  for (const card of cards)
    for (const filter of FILTERS) {
      if (filter.key !== "group" && isForage(card)) continue;
      for (const value of valuesOf(filter, card)) counts[filter.key][value]++;
    }
  return counts;
};

const SORT_KEYS = {
  number: (card) => card.id,
  name: (card) => card.name ?? null,
  points: (card) => card.points ?? null,
  cost: totalCost,
  length: (card) => card.length ?? null,
};

// Sorts ids by the chosen order. Only the main comparison is reversed for
// "desc": entries without a value (forage fish have no points or cost) stay
// at the end, and ties stay in card number order, whichever way it goes.
// Names are compared by the rules of `locale`, the language they are in.
export const sortIds = (ids, cardsById, sortBy = "number", sortOrder = "asc", locale = "en") => {
  const key = SORT_KEYS[sortBy] || SORT_KEYS.number;
  const sign = sortOrder === "desc" ? -1 : 1;
  return [...ids].sort((a, b) => {
    const cardA = cardsById[a];
    const cardB = cardsById[b];
    const keyA = key(cardA);
    const keyB = key(cardB);
    if (keyA == null || keyB == null) {
      if (keyA != null) return -1;
      if (keyB != null) return 1;
    } else {
      const comparison =
        typeof keyA === "string" ? keyA.localeCompare(keyB, locale) : keyA - keyB;
      if (comparison) return sign * comparison;
    }
    return cardA.id - cardB.id;
  });
};

// Query <-> URL query string. Only what differs from the default is written:
// a filter is listed by its switched-on values (an empty value means none),
// so `?zone=twilight&sort=points&order=desc` is a full, shareable view.

// The search text. Not `q`: with "Site search" on in the Analytics property
// (it was on for this site until December 2026 and can be switched on
// again), Google's tag looks in the address bar by itself for `q`, `s`,
// `search`, `query` and `keyword` when it starts, and sends what it finds
// there to Google Analytics as a search term. No parameter the site writes
// may have one of those names; test/address-guards.test.mjs checks it. See
// "View in the address" in CLAUDE.md.
const TEXT_PARAM = "find";

// The name the search text had at first, in early December 2026. Links with
// it have been shared, so an address that holds it and no `find` opens the
// same search. It is never written, and it is taken out of the address like
// a parameter of the view, so the address bar says `find` before Google's
// tag can read it.
const OLD_TEXT_PARAM = "q";

// Whom an address is written for when nobody says: a visitor whose own
// language is English, with nothing that has to be named.
const ANYBODY = { own: ENGLISH, keep: null };

/**
 * The view's parameters. `visitor` says whom the address is written for:
 * `own`, the language a plain address is shown in to this visitor, and
 * `keep`, a language that is named whatever the rule says (the one the
 * visitor picked while a pick cannot be kept in the browser, or the one
 * the address came with).
 */
export const toSearchParams = (query, visitor = ANYBODY) => {
  const params = new URLSearchParams();
  if (query.text) params.set(TEXT_PARAM, query.text);
  for (const filter of FILTERS) {
    const selection = query[filter.key];
    if (isDefault(filter, selection)) continue;
    params.set(filter.param, filter.values.filter((value) => selection[value]).join(","));
  }
  if (query.sortBy && query.sortBy !== "number") params.set("sort", query.sortBy);
  if (query.sortOrder === "desc") params.set("order", "desc");
  // The language is named only where the address would be read as another
  // one without it, by this visitor (src/i18n/i18n.mjs).
  const shown = query.language || ENGLISH;
  const language = visitor.keep === shown ? shown : languageToWrite(shown, !!query.text, visitor.own);
  if (language) params.set(LANG_PARAM, language);
  return params.toString();
};

/** The view an address holds; `own` is the visitor's own language, which
 * an address that names none and holds no search text is shown in
 * (src/i18n/visitor.js). */
export const fromSearchParams = (search, own = ENGLISH) => {
  const params = new URLSearchParams(search);
  const query = defaultQuery();
  query.text = (params.has(TEXT_PARAM) ? params.get(TEXT_PARAM) : params.get(OLD_TEXT_PARAM)) || "";
  for (const filter of FILTERS) {
    if (!params.has(filter.param)) continue;
    const listed = params.get(filter.param).split(",");
    query[filter.key] = Object.fromEntries(
      filter.values.map((value) => [value, listed.includes(value)])
    );
  }
  const sortBy = params.get("sort");
  if (SORTS.includes(sortBy)) query.sortBy = sortBy;
  if (params.get("order") === "desc") query.sortOrder = "desc";
  // An address with a search text and no language is English: such links
  // were shared from an English site and look for English words.
  query.language = languageOf(params.get(LANG_PARAM), !!query.text, own);
  return query;
};

// Two views that differ only in the search text. Typing in the search box
// changes the address without adding a Back step.
export const sameButText = (a, b) =>
  toSearchParams({ ...a, text: "" }) === toSearchParams({ ...b, text: "" });

// The parameters the view owns, in the order they are written. Any other
// parameter of the address (a campaign tag, say) is not the site's to
// change: it stays as it came, in front of the view.
export const VIEW_PARAMS = [TEXT_PARAM, ...FILTERS.map((filter) => filter.param), "sort", "order", LANG_PARAM];

// Read the way fromSearchParams reads it, so `f%69nd=…` counts as `find`
// here too. The old name of the search text goes with the view.
// (The "&" in front keeps URLSearchParams from dropping a leading "?".)
const isViewParam = (part) =>
  [...VIEW_PARAMS, OLD_TEXT_PARAM].includes([...new URLSearchParams(`&${part}`).keys()][0]);

/** `search` without the view's parameters; the rest letter for letter. */
export const withoutView = (search) =>
  search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => !isViewParam(part))
    .join("&");

/** The query string for `query`: what else `search` holds, then the view,
 * written for `visitor` (see toSearchParams). */
export const withView = (search, query, visitor) =>
  [withoutView(search), toSearchParams(query, visitor)].filter(Boolean).join("&");

/** The language `search` names, as a code, or null when it names none. */
export const languageNamed = (search) => languageCode(new URLSearchParams(search).get(LANG_PARAM));

/** Whether `search` names the search text the old way (see OLD_TEXT_PARAM). */
export const holdsOldName = (search) => new URLSearchParams(search).has(OLD_TEXT_PARAM);

/**
 * The page's address as Google Analytics is told it (App.js): `location`
 * without the view's parameters, put together the way Google's tag does it
 * when it is told nothing (scheme, host name, path and query; no port and
 * no fragment). So the tag is told what it read by itself before the view
 * was kept in the address.
 */
export const addressWithoutView = ({ protocol, hostname, pathname, search }) => {
  const rest = withoutView(search);
  return `${protocol}//${hostname}${pathname}${rest ? `?${rest}` : ""}`;
};
