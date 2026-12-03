// Checks the filter, count and sort logic of the search panel
// (src/search/filters.mjs) against the card data. The expected results are
// worked out here straight from the card fields, not with the module's own
// helpers, so a wrong rule in the module shows up as a difference.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FILTERS,
  SORTS,
  countValues,
  defaultQuery,
  fromSearchParams,
  matches,
  sortIds,
  toSearchParams,
} from "../src/search/filters.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
const byId = Object.fromEntries(cards.map((card) => [card.id, card]));
const allIds = cards.map((card) => card.id);
const forageIds = cards.filter((card) => card.group === "forage").map((card) => card.id);
const filterByKey = Object.fromEntries(FILTERS.map((filter) => [filter.key, filter]));

const run = (query) => allIds.filter((id) => matches(query, byId[id]));
const withSelection = (key, on) => {
  const query = defaultQuery();
  query[key] = Object.fromEntries(filterByKey[key].values.map((value) => [value, on.includes(value)]));
  return query;
};
const idsWhere = (predicate) => cards.filter(predicate).map((card) => card.id);
const notForage = (card) => card.group !== "forage";

// What each value means, read straight from the card fields.
const has = {
  group: { main: (c) => c.group === "main", starter: (c) => c.group === "starter", forage: (c) => c.group === "forage" },
  expansion: { base: (c) => c.expansion === "base", sr: (c) => c.expansion === "sr" },
  zones: { sunlight: (c) => c.sunlight > 0, twilight: (c) => c.twilight > 0, midnight: (c) => c.midnight > 0 },
  length: { small: (c) => c.length < 50, medium: (c) => c.length >= 50 && c.length < 150, large: (c) => c.length >= 150 },
  abilityType: {
    WhenPlayed: (c) => c.abilityType === "WhenPlayed",
    IfActivated: (c) => c.abilityType === "IfActivated",
    GameEnd: (c) => c.abilityType === "GameEnd",
  },
  cost: {
    cards: (c) => notForage(c) && c.cardCost > 0,
    eggs: (c) => notForage(c) && c.eggCost > 0,
    young: (c) => notForage(c) && c.youngCost > 0,
    school: (c) => notForage(c) && c.schoolFishCost > 0,
    consume: (c) => notForage(c) && c.consuming > 0,
    free: (c) => notForage(c) && !c.cardCost && !c.eggCost && !c.youngCost && !c.schoolFishCost && !c.consuming,
  },
  points: {
    "1-2": (c) => c.points >= 1 && c.points <= 2,
    "3-4": (c) => c.points >= 3 && c.points <= 4,
    "5-6": (c) => c.points >= 5 && c.points <= 6,
    "7+": (c) => c.points >= 7,
  },
  coral: {
    none: (c) => notForage(c) && c.coralCost === null,
    any: (c) => notForage(c) && /^any:/.test(c.coralCost ?? ""),
    green: (c) => notForage(c) && /^green:/.test(c.coralCost ?? ""),
    purple: (c) => notForage(c) && /^purple:/.test(c.coralCost ?? ""),
    blue: (c) => notForage(c) && /^blue:/.test(c.coralCost ?? ""),
  },
  tags: Object.fromEntries(
    ["Bioluminescent", "Camouflage", "Electric", "Predator", "Venomous"].map((tag) => [tag, (c) => notForage(c) && c[tag] > 0])
  ),
};

test("the panel has exactly the filters described here, each with more than one value", () => {
  assert.deepEqual(FILTERS.map((f) => f.key).sort(), Object.keys(has).sort());
  for (const filter of FILTERS) {
    assert.deepEqual(filter.values, Object.keys(has[filter.key]), filter.key);
    assert.ok(filter.values.length > 1, `${filter.key} has one value`);
  }
});

test("every value of every filter matches at least one card, so no chip is dead", () => {
  for (const filter of FILTERS)
    for (const value of filter.values)
      assert.ok(cards.some(has[filter.key][value]), `${filter.key}=${value} matches nothing`);
});

test("with no filter set, all 215 cards and 3 forage fish are listed in number order", () => {
  const ids = sortIds(run(defaultQuery()), byId);
  assert.equal(ids.length, 218);
  assert.deepEqual(ids, [...allIds].sort((a, b) => a - b));
  const counts = countValues(ids.map((id) => byId[id]));
  assert.deepEqual(counts.group, { main: 200, starter: 15, forage: 3 });
  assert.deepEqual(counts.expansion, { base: 135, sr: 80 });
});

test("each filter alone with one value: the cards with that value", () => {
  for (const filter of FILTERS) {
    if (filter.mode === "pays") continue; // checked below
    for (const value of filter.values) {
      const got = run(withSelection(filter.key, [value]));
      // An "all" filter with one value and an "any" filter with one value
      // both mean: the entries that have it.
      assert.deepEqual(got, idsWhere(has[filter.key][value]), `${filter.key}=${value}`);
    }
  }
});

test("each 'any' filter with one value switched off: the cards that have another value", () => {
  for (const filter of FILTERS.filter((f) => f.mode === "any")) {
    for (const value of filter.values) {
      const others = filter.values.filter((v) => v !== value);
      const want = idsWhere((card) => others.some((v) => has[filter.key][v](card)));
      assert.deepEqual(run(withSelection(filter.key, others)), want, `${filter.key} without ${value}`);
    }
  }
});

test("cost: switching a resource off hides every card that needs it, and the forage fish", () => {
  const cost = filterByKey.cost;
  for (const value of cost.values) {
    const on = cost.values.filter((v) => v !== value);
    const want = idsWhere((card) => notForage(card) && !has.cost[value](card));
    assert.deepEqual(run(withSelection("cost", on)), want, `cost without ${value}`);
  }
  // Only "Free" on: the fish that cost nothing at all.
  assert.deepEqual(run(withSelection("cost", ["free"])), idsWhere(has.cost.free));
  // Eggs and cards on: fish paid with only eggs and/or cards.
  const eggsCards = idsWhere(
    (c) => notForage(c) && (c.eggCost > 0 || c.cardCost > 0) && !c.youngCost && !c.schoolFishCost && !c.consuming
  );
  assert.deepEqual(run(withSelection("cost", ["eggs", "cards"])), eggsCards);
});

test("tags: two tags switched on means cards with both", () => {
  const got = run(withSelection("tags", ["Predator", "Venomous"]));
  assert.deepEqual(got, idsWhere((c) => c.Predator > 0 && c.Venomous > 0));
  assert.ok(got.length > 0);
});

test("two filters combined: twilight fish from Sharks & Reefs worth 5 or more points", () => {
  const query = defaultQuery();
  query.zones = { sunlight: false, twilight: true, midnight: false };
  query.expansion = { base: false, sr: true };
  query.points = { "1-2": false, "3-4": false, "5-6": true, "7+": true };
  const want = idsWhere((c) => c.twilight > 0 && c.expansion === "sr" && c.points >= 5);
  assert.deepEqual(run(query), want);
  assert.ok(want.length > 0);
});

test("clearing every value of a filter lists nothing, the forage fish included", () => {
  for (const filter of FILTERS.filter((f) => f.mode !== "all"))
    assert.deepEqual(run(withSelection(filter.key, [])), [], filter.key);
});

test("an empty result counts zero everywhere", () => {
  const counts = countValues([]);
  for (const filter of FILTERS)
    for (const value of filter.values) assert.equal(counts[filter.key][value], 0);
});

test("forage fish: kept by the filters they have values for, hidden by the ones they do not", () => {
  const shownForage = (query) => run(query).filter((id) => forageIds.includes(id));
  // They are base-game fish with a zone and a length.
  assert.deepEqual(shownForage(withSelection("expansion", ["base"])), forageIds);
  assert.deepEqual(shownForage(withSelection("expansion", ["sr"])), []);
  assert.deepEqual(shownForage(withSelection("zones", ["twilight"])), [217]);
  assert.deepEqual(shownForage(withSelection("length", ["small"])), forageIds);
  // No ability, cost, points, coral or tags: any restriction there hides them.
  for (const key of ["abilityType", "cost", "points", "coral"]) {
    const values = filterByKey[key].values;
    assert.deepEqual(shownForage(withSelection(key, values.slice(1))), [], key);
    assert.deepEqual(shownForage(withSelection(key, values)), forageIds, key);
  }
  assert.deepEqual(shownForage(withSelection("tags", ["Predator"])), []);
});

// A small seeded generator, so the random combinations are the same each run.
const random = (() => {
  let seed = 42;
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
})();
const randomQuery = () => {
  const query = defaultQuery();
  for (const filter of FILTERS) {
    const chance = filter.mode === "all" ? 0.15 : 0.75;
    if (random() < 0.5)
      query[filter.key] = Object.fromEntries(filter.values.map((v) => [v, random() < chance]));
  }
  query.sortBy = SORTS[Math.floor(random() * SORTS.length)];
  query.sortOrder = random() < 0.5 ? "asc" : "desc";
  return query;
};

test("counts agree with the cards shown, for 2000 random combinations", () => {
  let empty = 0;
  for (let i = 0; i < 2000; i++) {
    const query = randomQuery();
    const shown = sortIds(run(query), byId, query.sortBy, query.sortOrder).map((id) => byId[id]);
    const shownCards = shown.filter(notForage);
    const counts = countValues(shown);
    if (shown.length === 0) empty++;
    // Header: main + starter + mat = everything on screen.
    assert.equal(counts.group.main + counts.group.starter + counts.group.forage, shown.length);
    for (const filter of FILTERS) {
      for (const value of filter.values) {
        const pool = filter.key === "group" ? shown : shownCards;
        assert.equal(counts[filter.key][value], pool.filter(has[filter.key][value]).length, `${filter.key}=${value}`);
        // A switched-off chip of an "any" filter with one value per card
        // shows zero: none of its cards can be on screen.
      }
    }
    // Filters where each card has exactly one value: the switched-on chips
    // add up to the cards shown.
    for (const key of ["expansion", "length", "abilityType", "points", "coral"]) {
      const sum = filterByKey[key].values.filter((v) => query[key][v]).reduce((s, v) => s + counts[key][v], 0);
      assert.equal(sum, shownCards.length, key);
      for (const v of filterByKey[key].values) if (!query[key][v]) assert.equal(counts[key][v], 0, `${key}=${v} off`);
    }
  }
  assert.ok(empty > 0 && empty < 2000, `empty results: ${empty}`);
});

const assertSorted = (ids, keyOf, order) => {
  for (let i = 1; i < ids.length; i++) {
    const [a, b] = [byId[ids[i - 1]], byId[ids[i]]];
    const [ka, kb] = [keyOf(a), keyOf(b)];
    if (ka == null) {
      assert.equal(kb, null, `${a.name} without a value before ${b.name}`);
      assert.ok(a.id < b.id);
      continue;
    }
    if (kb == null) continue;
    const cmp = typeof ka === "string" ? ka.localeCompare(kb, "en") : ka - kb;
    if (cmp === 0) assert.ok(a.id < b.id, `tie ${a.name}/${b.name} not in number order`);
    else assert.ok(order === "asc" ? cmp < 0 : cmp > 0, `${a.name} before ${b.name} (${order})`);
  }
};

const keyOf = {
  number: (c) => c.id,
  name: (c) => c.name,
  points: (c) => c.points,
  cost: (c) => (c.group === "forage" ? null : (c.cardCost || 0) + (c.eggCost || 0) + (c.youngCost || 0) + (c.schoolFishCost || 0)),
  length: (c) => c.length,
};

// Sorting starts from a shuffled list, so a sort that leaves ties or the
// forage fish where it found them is caught.
const shuffled = (() => {
  const ids = [...allIds];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
})();

test("each sort order, both ways, with ties in number order and the forage fish placed", () => {
  for (const sortBy of SORTS) {
    for (const order of ["asc", "desc"]) {
      const ids = sortIds(shuffled, byId, sortBy, order);
      assert.equal(ids.length, 218);
      assert.deepEqual([...ids].sort((a, b) => a - b), [...allIds].sort((a, b) => a - b));
      assertSorted(ids, keyOf[sortBy], order);
    }
  }
  // The forage fish have no points or cost: they come last in both directions.
  for (const sortBy of ["points", "cost"])
    for (const order of ["asc", "desc"])
      assert.deepEqual(sortIds(shuffled, byId, sortBy, order).slice(-3), forageIds, `${sortBy} ${order}`);
  // They have a length (1, 3 and 9 cm), so they sort with the small fish.
  assert.equal(byId[sortIds(allIds, byId, "length", "asc")[0]].name, "Catalina Goby");
  // There are ties to break: many cards share points, cost and length.
  const points3 = sortIds(shuffled, byId, "points", "desc").filter((id) => byId[id].points === 3);
  assert.ok(points3.length > 1);
  assert.deepEqual(points3, [...points3].sort((a, b) => a - b));
  assert.equal(byId[sortIds(shuffled, byId, "points", "desc")[0]].points, 12);
  assert.notDeepEqual(shuffled, allIds);
});

test("sorting does not change the list it is given and accepts an unknown order", () => {
  const ids = [5, 3, 216, 1];
  const copy = [...ids];
  assert.deepEqual(sortIds(ids, byId, "nonsense"), [1, 3, 5, 216]);
  assert.deepEqual(ids, copy);
});

test("the default view has an empty query string", () => {
  assert.equal(toSearchParams(defaultQuery()), "");
  assert.deepEqual(fromSearchParams(""), defaultQuery());
});

test("a query survives the trip through the URL", () => {
  for (let i = 0; i < 500; i++) {
    const query = randomQuery();
    query.text = random() < 0.3 ? "[FishEgg] shark & ray" : "";
    assert.deepEqual(fromSearchParams(toSearchParams(query)), query);
  }
});

test("the query string is short and readable", () => {
  const query = defaultQuery();
  query.zones = { sunlight: false, twilight: true, midnight: false };
  query.tags.Predator = true;
  query.cost.eggs = false;
  query.sortBy = "points";
  query.sortOrder = "desc";
  assert.equal(
    decodeURIComponent(toSearchParams(query)),
    "zone=twilight&cost=cards,young,school,consume,free&tags=Predator&sort=points&order=desc"
  );
  // An empty list switches every value off; unknown values and orders are ignored.
  const parsed = fromSearchParams("?zone=&points=7%2B,banana&sort=weight&order=up");
  assert.deepEqual(parsed.zones, { sunlight: false, twilight: false, midnight: false });
  assert.deepEqual(parsed.points, { "1-2": false, "3-4": false, "5-6": false, "7+": true });
  assert.equal(parsed.sortBy, "number");
  assert.equal(parsed.sortOrder, "asc");
});
