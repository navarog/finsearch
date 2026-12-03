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
export const sortIds = (ids, cardsById, sortBy = "number", sortOrder = "asc") => {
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
        typeof keyA === "string" ? keyA.localeCompare(keyB, "en") : keyA - keyB;
      if (comparison) return sign * comparison;
    }
    return cardA.id - cardB.id;
  });
};

// Query <-> URL query string. Only what differs from the default is written:
// a filter is listed by its switched-on values (an empty value means none),
// so `?zone=twilight&sort=points&order=desc` is a full, shareable view.
export const toSearchParams = (query) => {
  const params = new URLSearchParams();
  if (query.text) params.set("q", query.text);
  for (const filter of FILTERS) {
    const selection = query[filter.key];
    if (isDefault(filter, selection)) continue;
    params.set(filter.param, filter.values.filter((value) => selection[value]).join(","));
  }
  if (query.sortBy && query.sortBy !== "number") params.set("sort", query.sortBy);
  if (query.sortOrder === "desc") params.set("order", "desc");
  return params.toString();
};

export const fromSearchParams = (search) => {
  const params = new URLSearchParams(search);
  const query = defaultQuery();
  query.text = params.get("q") || "";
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
  return query;
};
