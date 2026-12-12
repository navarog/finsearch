// What the site removes from a visitor's browser of the time it used Google
// Analytics (src/leftovers/leftovers.mjs): the answer to the question that
// was on the page, under this site's own name, and the cookies of Google's
// tag, by name, from the path `/` of the host. Held here in Node, on a
// browser's `window` and `document` played by the test: which names count
// as the tag's, what is written to remove one, that the answer goes
// whatever it holds, that nothing else is touched, and that a load which
// finds nothing writes nothing. e2e/leftovers.spec.mjs holds the same in a
// browser, with cookies the browser keeps.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/count-pins.test.mjs pins it). Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answerName, isTagCookie, removals, removeLeftovers, tagCookies } from "../src/leftovers/leftovers.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SITE = JSON.parse(read("package.json")).name;
const SISTERS = JSON.parse(read("src/footer/sites.json"))
  .map((site) => site.id)
  .filter((id) => id !== SITE);

test("the answer was kept under the site's own name", () => {
  assert.equal(answerName(SITE), `${SITE}.analytics-choice`);
  for (const sister of SISTERS) assert.notEqual(answerName(sister), answerName(SITE));
});

test("the tag's cookies are _ga, every _ga_<id>, _gid and every name that begins with _gat, and no other", () => {
  for (const name of ["_ga", "_ga_OWNID12345", "_ga_ANYOTHERID", "_gid", "_gat", "_gat_UA_1234567_1", "_gat_anything"]) assert.equal(isTagCookie(name), true, name);
  for (const name of ["", "ga", "_g", "_gaexp", "_gac_UA-1234567-1", "_gcl_au", "_gidx", "__ga", "_GA", "session", `${SITE}.language`]) assert.equal(isTagCookie(name), false, name);
});

test("the names are read from what document.cookie gives, each once", () => {
  assert.deepEqual(tagCookies("_ga=GA1.1.1.2; other=1; _ga_ABC=GS1.1; _gid=x; _ga=again;  _gat_UA_1=1"), ["_ga", "_ga_ABC", "_gid", "_gat_UA_1"]);
  assert.deepEqual(tagCookies("other=_ga; another=_gid=1"), []);
  for (const none of ["", undefined, null]) assert.deepEqual(tagCookies(none), []);
});

test("a cookie is removed from the path / once for each form of its domain: none, the host, the host with a dot", () => {
  assert.deepEqual(removals("_ga", "navarog.github.io"), [
    "_ga=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/",
    "_ga=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=navarog.github.io",
    "_ga=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.navarog.github.io",
  ]);
});

/** A browser for one page load: its localStorage and its cookies, with every write kept in `written`. */
function browser({ stored = {}, cookies = "", host = "navarog.github.io" } = {}) {
  const store = new Map(Object.entries(stored));
  const written = [];
  const before = { window: globalThis.window, document: globalThis.document };
  globalThis.window = {
    location: { hostname: host },
    localStorage: {
      getItem: (name) => (store.has(name) ? store.get(name) : null),
      setItem: (name, value) => (written.push(`setItem ${name}`), store.set(name, String(value))),
      removeItem: (name) => (written.push(`removeItem ${name}`), store.delete(name)),
    },
  };
  globalThis.document = {
    get cookie() {
      return cookies;
    },
    set cookie(value) {
      written.push(`cookie ${value}`);
    },
  };
  return { store, written, leave: () => Object.assign(globalThis, before) };
}

for (const [what, value] of [
  ["a yes", JSON.stringify({ choice: "granted", date: "2026-12-01T10:00:00.000Z" })],
  ["a no", JSON.stringify({ choice: "denied", date: "2026-12-01T10:00:00.000Z" })],
  ["a yes older than 180 days", JSON.stringify({ choice: "granted", date: "2025-01-01T10:00:00.000Z" })],
  ["something that is no JSON", "granted;{"],
  ["nothing at all", ""],
]) {
  test(`an answer that holds ${what} is removed, and a kept language and a sister site's entries are not touched`, () => {
    const others = { [`${SITE}.language`]: "de", [`${SISTERS[0]}.analytics-choice`]: "{}", [`${SISTERS[0]}.language`]: "es" };
    const page = browser({ stored: { [answerName(SITE)]: value, ...others } });
    try {
      removeLeftovers(SITE);
      assert.deepEqual(page.written, [`removeItem ${answerName(SITE)}`]);
      assert.deepEqual(Object.fromEntries(page.store), others);
    } finally {
      page.leave();
    }
  });
}

test("each of the tag's cookies is removed in the three forms, a sister site's among them, and no other cookie is written", () => {
  const page = browser({ cookies: "_ga=1; _ga_OWN=2; _ga_SISTER=3; _gid=4; _gat_UA_1=5; another=6; _gaexp=7" });
  try {
    removeLeftovers(SITE);
    const names = ["_ga", "_ga_OWN", "_ga_SISTER", "_gid", "_gat_UA_1"];
    assert.deepEqual(page.written, names.flatMap((name) => removals(name, "navarog.github.io").map((removal) => `cookie ${removal}`)));
  } finally {
    page.leave();
  }
});

test("a page load that finds nothing writes nothing and removes nothing: no mark is kept", () => {
  const page = browser({ stored: { [`${SITE}.language`]: "de" }, cookies: "another=6" });
  try {
    removeLeftovers(SITE);
    removeLeftovers(SITE);
    assert.deepEqual(page.written, []);
    assert.deepEqual(Object.fromEntries(page.store), { [`${SITE}.language`]: "de" });
  } finally {
    page.leave();
  }
});

test("a browser that refuses its storage or its cookies stops nothing", () => {
  const before = { window: globalThis.window, document: globalThis.document };
  const refuse = () => {
    throw new Error("refused");
  };
  globalThis.window = { location: { hostname: "navarog.github.io" }, get localStorage() { return refuse(); } };
  globalThis.document = { get cookie() { return refuse(); } };
  try {
    assert.doesNotThrow(() => removeLeftovers(SITE));
  } finally {
    Object.assign(globalThis, before);
  }
});

test("the file reads and writes nothing but the answer's entry and the cookies, and names no host", () => {
  const code = read("src/leftovers/leftovers.mjs");
  assert.equal(code.split("localStorage.").length - 1, 2, "one read and one removal");
  assert.doesNotMatch(code, /setItem|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|https?:/);
});

test("the app removes the leftovers once, when the page loads, under this site's own name", () => {
  const app = read("src/App.js");
  const calls = [...app.matchAll(/\bremoveLeftovers\(([^)]*)\)/g)].map((match) => match[1]);
  assert.deepEqual(calls, [`"${SITE}"`]);
  assert.match(app, /^removeLeftovers\(/m, "at the top of the file, not in a component");
  const users = ["src/App.js"];
  assert.match(read(users[0]), /import \{ removeLeftovers \} from "\.\/leftovers\/leftovers\.mjs";/);
});
