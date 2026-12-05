// Checks what the address keeps and what Google Analytics is told of it:
// parameters that are not the view's stay as they came, the old name of the
// search text (`q`) is read and never written, no parameter the site writes
// has a name that Google's tag reads as a search, and the address given to
// the tag is the one without the view. The query-string part of
// src/search/filters.mjs; run with `npm run test:data`. The filters
// themselves, and the writing and reading of the view, are in
// test/filters.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILTERS,
  SORTS,
  VIEW_PARAMS,
  addressWithoutView,
  defaultQuery,
  fromSearchParams,
  holdsOldName,
  sameButText,
  toSearchParams,
  withView,
  withoutView,
} from "../src/search/filters.mjs";

const isOnByDefault = (filter) => filter.mode !== "all";

// A view with everything changed from its default, so that every parameter
// the site can write is written.
const everythingChanged = () => {
  const query = { ...defaultQuery(), text: "shark", sortBy: SORTS[1], sortOrder: "desc", language: "de" };
  for (const filter of FILTERS) query[filter.key][filter.values[0]] = !isOnByDefault(filter);
  return query;
};

// Each parameter of the view alone, changed from its default.
const eachAlone = () => [
  { ...defaultQuery(), text: "[FishEgg] shark & ray 50%" },
  ...FILTERS.flatMap((filter) =>
    filter.values.map((value) => {
      const query = defaultQuery();
      query[filter.key][value] = !isOnByDefault(filter);
      return query;
    })
  ),
  ...SORTS.slice(1).map((sortBy) => ({ ...defaultQuery(), sortBy })),
  { ...defaultQuery(), sortOrder: "desc" },
  { ...defaultQuery(), language: "de" },
];

test("the parameters of the view are the ones the site writes, in that order", () => {
  assert.deepEqual(VIEW_PARAMS, ["find", "deck", "expansion", "zone", "length", "ability", "cost", "points", "coral", "tags", "sort", "order", "lang"]);
  assert.equal(new Set(VIEW_PARAMS).size, VIEW_PARAMS.length);
  assert.deepEqual([...new URLSearchParams(toSearchParams(everythingChanged())).keys()], VIEW_PARAMS);
});

// Google's tag does not wait to be told the address for this: when it starts
// it looks in the address bar for these names and sends the value it finds
// to Google Analytics as a search term. That is "Site search" in the
// property's Enhanced measurement, with Google's own list of names. It was
// on for this site until December 2026 and can be switched on again. A
// parameter of the view with one of these names would hand the view to
// Google.
const READ_BY_GOOGLE_AS_A_SEARCH = ["q", "s", "search", "query", "keyword"];

test("no parameter the site writes has a name that Google's tag reads from the address as a search", () => {
  for (const name of VIEW_PARAMS) assert.ok(!READ_BY_GOOGLE_AS_A_SEARCH.includes(name.toLowerCase()), name);
  for (const query of [everythingChanged(), ...eachAlone()])
    for (const name of new URLSearchParams(toSearchParams(query)).keys())
      assert.ok(!READ_BY_GOOGLE_AS_A_SEARCH.includes(name), `${name} in ${toSearchParams(query)}`);
});

test("an old link with q opens the same search, and is written with find", () => {
  const old = fromSearchParams("?q=shark&zone=twilight&sort=points");
  assert.deepEqual(old, fromSearchParams("?find=shark&zone=twilight&sort=points"));
  assert.equal(old.text, "shark");
  assert.equal(toSearchParams(old), "find=shark&zone=twilight&sort=points");
  assert.equal(withView("?q=shark&zone=twilight&sort=points", old), "find=shark&zone=twilight&sort=points");
  // Whatever the text holds.
  for (const text of ["[FishEgg] shark & ray 50%", "a+b = c", "#7?x=1&zone=midnight", "jalapeño ☃", " two  spaces "]) {
    const search = `?${new URLSearchParams({ q: text })}`;
    assert.equal(fromSearchParams(search).text, text, search);
    assert.equal(withView(search, fromSearchParams(search)), toSearchParams({ ...defaultQuery(), text }), search);
  }
});

test("with both names in the address, find is the search and q is dropped", () => {
  assert.equal(fromSearchParams("?find=shark&q=eel").text, "shark");
  assert.equal(fromSearchParams("?q=eel&find=shark").text, "shark");
  // Also an empty find: the search box was cleared after the link was made.
  assert.equal(fromSearchParams("?find=&q=eel").text, "");
  for (const search of ["?find=shark&q=eel", "?q=eel&find=shark", "?q=eel&utm_source=bgg&find=shark&q=goby"])
    assert.ok(!holdsOldName(`?${withView(search, fromSearchParams(search))}`), search);
  assert.equal(withView("?q=eel&find=shark", fromSearchParams("?q=eel&find=shark")), "find=shark");
  assert.equal(withView("?find=&q=eel", fromSearchParams("?find=&q=eel")), "");
});

test("an address the site writes never holds q, whatever it was opened with", () => {
  for (const search of ["?q=shark", "?q=", "?q", "?Q=shark&q=eel", "?%71=shark", "?utm_source=bgg&q=shark&q=eel&zone=twilight"]) {
    const written = withView(search, fromSearchParams(search));
    assert.ok(!holdsOldName(`?${written}`), `${search} -> ${written}`);
    assert.ok(!holdsOldName(`?${withoutView(search)}`), search);
  }
  assert.ok(holdsOldName("?q=shark"));
  assert.ok(holdsOldName("?zone=twilight&%71=shark")); // spelt with a percent code
  assert.ok(!holdsOldName("?find=shark&Q=x&query=y"));
  assert.ok(!holdsOldName(""));
});

test("parameters that are not the view's stay as they came, in front of the view", () => {
  const twilight = fromSearchParams("?zone=twilight");
  assert.equal(withView("?utm_source=bgg&utm_medium=forum", twilight), "utm_source=bgg&utm_medium=forum&zone=twilight");
  // Letter for letter: not decoded, not encoded again, not reordered.
  assert.equal(withView("?b=%7e+x&a&=&c=1=2", twilight), "b=%7e+x&a&=&c=1=2&zone=twilight");
  // What the address held of the view is replaced, wherever it stood.
  assert.equal(withView("?zone=midnight&utm_source=bgg&find=old&sort=name&tags=Predator", twilight), "utm_source=bgg&zone=twilight");
  assert.equal(withView("?utm_source=bgg&zone=midnight", defaultQuery()), "utm_source=bgg");
  assert.equal(withView("", defaultQuery()), "");
  assert.equal(withView("?", twilight), "zone=twilight");
});

test("every parameter of the view is written and read back with other parameters around it", () => {
  const others = "utm_source=bgg&fbclid=A%2bB&x";
  for (const query of [everythingChanged(), ...eachAlone()]) {
    const view = toSearchParams(query);
    // Opened with the view in the middle of the others, or in front of them.
    for (const opened of [`?utm_source=bgg&${view}&fbclid=A%2bB&x`, `?${view}&${others}`]) {
      assert.deepEqual(fromSearchParams(opened), query, opened);
      assert.equal(withView(opened, fromSearchParams(opened)), `${others}&${view}`, opened);
      assert.equal(withoutView(opened), others, opened);
    }
    // Writing it again changes nothing.
    assert.equal(withView(`?${others}&${view}`, query), `${others}&${view}`);
    // And back to the default view: the others are all that is left.
    assert.equal(withView(`?${others}&${view}`, defaultQuery()), others);
  }
});

test("nothing of the view is left in an address without it, however it was spelt", () => {
  for (const [search, rest] of [
    ["", ""],
    ["?find=shark", ""],
    ["?q=shark", ""], // the old name goes with the view
    ["?find=shark&deck=main&expansion=sr&zone=twilight&length=large&ability=GameEnd&cost=eggs&points=7%2B&coral=any&tags=Predator&sort=points&order=desc&lang=de", ""],
    ["?find=shark&find=eel&zone=&zone&tags", ""], // repeated, empty, without a value
    ["?f%69nd=shark&z%6fne=twilight&%71=eel", ""], // spelt with percent codes: read as find, zone and q
    ["?utm_source=bgg&find=shark&fbclid=abc&zone=twilight&q=eel", "utm_source=bgg&fbclid=abc"],
    ["?FIND=shark&Q=shark&query=shark&zones=twilight&sorted=name", "FIND=shark&Q=shark&query=shark&zones=twilight&sorted=name"], // not the view's names
  ]) {
    assert.equal(withoutView(search), rest, search);
    // Whatever was removed is exactly what the view reads.
    assert.deepEqual(fromSearchParams(rest), defaultQuery(), search);
  }
});

test("only a change of the search text counts as typing", () => {
  const a = defaultQuery();
  assert.ok(sameButText(a, { ...a, text: "shark" }));
  assert.ok(!sameButText(a, { ...a, sortBy: "name" }));
  assert.ok(!sameButText(a, { ...a, sortOrder: "desc" }));
  assert.ok(!sameButText(a, { ...a, language: "de" }));
  assert.ok(!sameButText(a, { ...a, zones: { ...a.zones, midnight: false } }));
  assert.ok(!sameButText(a, { ...a, tags: { ...a.tags, Predator: true } }));
});

test("Google Analytics is told the address its tag read before, without the view", () => {
  const at = (href) => addressWithoutView(new URL(href));
  const site = "https://navarog.github.io/finsearch/";
  assert.equal(at(site), site);
  assert.equal(at(`${site}?find=shark&zone=twilight&sort=points&order=desc&lang=de`), site);
  assert.equal(at(`${site}?utm_source=bgg&find=shark&zone=twilight`), `${site}?utm_source=bgg`);
  // An old link: the search text is not passed on under its old name either.
  assert.equal(at(`${site}?q=shark&zone=twilight`), site);
  assert.equal(at(`${site}?utm_source=bgg&q=shark`), `${site}?utm_source=bgg`);
  // A parameter that is not the view's is passed on as before, whatever its
  // name.
  assert.equal(at(`${site}?query=shark&zone=twilight`), `${site}?query=shark`);
  // Without the view the address is the one the tag builds by itself:
  // scheme, host name, path and query, no port and no fragment.
  assert.equal(at(`${site}?utm_source=bgg#top`), `${site}?utm_source=bgg`);
  assert.equal(at("http://127.0.0.1:4220/finsearch/?zone=midnight#x"), "http://127.0.0.1/finsearch/");
});
