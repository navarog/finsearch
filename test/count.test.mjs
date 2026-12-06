// The count without cookies (src/count/count.mjs): what it sends, where to,
// when, and what the page says about it. The sender is run here with
// stand-ins for the browser and a `fetch` that sends nothing; each scene
// loads it anew, as a page load does. The same checks in a real browser, with
// a stand-in for the counter, are e2e/count.spec.mjs.
//
// The same file in wyrmsearch, finsearch and expeditions; the sender is
// pinned by test/consent.test.mjs. What differs between the sites is each
// one's name, and with it its count address.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const site = JSON.parse(read("package.json")).name;

// This site's count address: the counter's site for it.
const VISITS = `https://navarog-${site}.goatcounter.com/count`;
// The address page views and events are counted at: one counter's site for all the card searches,
// which keeps no sessions. The page's second line is empty until that site is switched on.
const VIEWS = "https://navarog.goatcounter.com/count";
const PUBLISHED = "navarog.github.io";
const SISTER = ["wingsearch", "wyrmsearch"].find((name) => name !== site);
// A word that stands wherever a visitor's own words can stand.
const WORD = "zzsecret";

// ---- The browser, played

const sent = [];
const listeners = [];
const unhandled = [];
let fetchDoes = "resolves";
process.on("unhandledRejection", (error) => unhandled.push(String(error)));
globalThis.fetch = (address, init) => {
  if (fetchDoes === "throws") throw new TypeError("fetch is not for you");
  sent.push({ address, init });
  return fetchDoes === "rejects" ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve();
};
globalThis.window = globalThis;
Object.defineProperty(globalThis, "navigator", { value: { webdriver: false }, configurable: true, writable: true });

let loads = 0;
/** A page load: the sender loaded anew in a browser that is as described. */
async function page({ host = PUBLISHED, referrer = "", visible = true, webdriver = false, framed = false, visits = VISITS, views = "" } = {}) {
  // `visits` and `views` are what the page's two lines hold: an address, "" for a line that is
  // empty (as the second one is today), null for a line that is not there.
  sent.length = 0;
  listeners.length = 0;
  fetchDoes = "resolves";
  const lines = { "count-visits": visits, "count-views": views };
  globalThis.location = { origin: `https://${host}`, hostname: host };
  globalThis.parent = framed ? {} : globalThis;
  globalThis.navigator.webdriver = webdriver;
  globalThis.document = {
    referrer,
    visibilityState: visible ? "visible" : "hidden",
    addEventListener: (name, fn) => listeners.push(fn),
    removeEventListener: (name, fn) => listeners.splice(listeners.indexOf(fn), listeners.includes(fn) ? 1 : 0),
    // The page's count addresses, as public/index.html holds them.
    querySelector: (selector) => {
      const name = /^meta\[name="([\w-]+)"\]$/.exec(selector)?.[1];
      return typeof lines[name] === "string" ? { content: lines[name] } : null;
    },
  };
  return import(`${url("src/count/count.mjs").href}?load=${++loads}`);
}
const to = (request) => request.address.split("?")[0];
const fields = (request) => Object.fromEntries(new URL(request.address).searchParams);
const becomesVisible = () => {
  document.visibilityState = "visible";
  listeners.slice().forEach((fn) => fn());
};
const t = (text) => text;

// ---- What is sent

test("a page load of the published site sends the visit: one request, built from fixed words", async () => {
  const { countVisit } = await page();
  countVisit(site, "list");
  assert.deepEqual(sent, [
    {
      address: `${VISITS}?p=%2F`,
      // No cookie is sent and none is kept, the page's address does not travel
      // as a referrer, and the request has no body and no headers of its own.
      init: { method: "POST", mode: "no-cors", keepalive: true, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" },
    },
  ]);
  assert.equal(listeners.length, 0, "no listener is left behind");
});

test("while the second address is empty, nothing at all is sent for a view or an event", async () => {
  for (const views of ["", null]) {
    const { countVisit, countView, countEvent } = await page({ views });
    countVisit(site, "list");
    countView(site, "list");
    countEvent(site, "something-done");
    assert.deepEqual(sent.map(to), [VISITS], "the visit alone");
    assert.deepEqual(sent.map(fields), [{ p: "/" }]);
  }
});

test("with the second address set, the first view goes with the visit, to that address, under this site's name", async () => {
  const { countVisit } = await page({ views: VIEWS });
  countVisit(site, "list");
  // The visit to the visits address, the view to the views address, and nothing to any other.
  assert.deepEqual(sent.map(to), [VISITS, VIEWS]);
  assert.deepEqual(sent.map(fields), [{ p: "/" }, { p: `${site}-view-list`, e: "true" }]);
  assert.ok(fields(sent[1]).p.startsWith(`${site}-view-`));
  assert.deepEqual(sent[1].init, sent[0].init);
});

test("a later view and an event go to the second address, each under this site's name, and none carries `ns`", async () => {
  const { countVisit, countView, countEvent } = await page({ views: VIEWS });
  countVisit(site, "list");
  countView(site, "card");
  countEvent(site, "something-done");
  assert.deepEqual(sent.map(to), [VISITS, VIEWS, VIEWS, VIEWS]);
  assert.deepEqual(sent.slice(1).map(fields), [
    { p: `${site}-view-list`, e: "true" },
    { p: `${site}-view-card`, e: "true" },
    { p: `${site}-something-done`, e: "true" },
  ]);
  for (const request of sent) {
    assert.ok(!("ns" in fields(request)), request.address);
    assert.doesNotMatch(request.address, /[?&]ns=/);
  }
});

test("a second call in the same page load sends nothing more", async () => {
  const { countVisit } = await page({ views: VIEWS });
  countVisit(site, "list");
  countVisit(site, "list");
  assert.equal(sent.length, 2);
});

test("of the page a visitor came from, the host alone is passed on", async () => {
  const cases = [
    ["", undefined],
    ["not an address", undefined],
    ["https://www.google.com/", "https://www.google.com"],
    [`https://forum.example/thread/123?x=${WORD}#${WORD}`, "https://forum.example"],
    [`https://forum.example:8443/${WORD}`, "https://forum.example:8443"],
    ["android-app://com.example.app/", "android-app://com.example.app"],
    // The sister sites are on this site's host: each by its name, without its view.
    [`https://${PUBLISHED}/${SISTER}/?find=${WORD}`, `https://${PUBLISHED}/${SISTER}/`],
    // This site itself: a reload, a link opened in a new tab.
    [`https://${PUBLISHED}/${site}/?find=${WORD}`, undefined],
    [`https://${PUBLISHED}/`, `https://${PUBLISHED}`],
    [`https://${PUBLISHED}/${WORD}/page?find=${WORD}`, `https://${PUBLISHED}`],
  ];
  for (const [referrer, host] of cases) {
    const { countVisit } = await page({ referrer });
    countVisit(site, "list");
    assert.deepEqual(fields(sent[0]), host === undefined ? { p: "/" } : { p: "/", r: host }, `from ${JSON.stringify(referrer)}`);
    assert.ok(!sent[0].address.includes(WORD), `the word is not sent, from ${JSON.stringify(referrer)}`);
  }
});

test("an automated browser says that it is one, and a visitor's browser says nothing of the kind", async () => {
  const automated = await page({ webdriver: true, views: VIEWS });
  automated.countVisit(site, "list");
  assert.deepEqual(sent.map(fields), [{ p: "/", b: "153" }, { p: `${site}-view-list`, e: "true", b: "153" }]);
  const visitor = await page({ views: VIEWS });
  visitor.countVisit(site, "list");
  assert.deepEqual(sent.map(fields), [{ p: "/" }, { p: `${site}-view-list`, e: "true" }]);
});

// ---- When, and where from

test("a hidden page sends nothing until it is seen, and then once", async () => {
  const { countVisit } = await page({ visible: false, views: VIEWS });
  countVisit(site, "list");
  assert.deepEqual([sent.length, listeners.length], [0, 1]);
  becomesVisible();
  assert.deepEqual([sent.length, listeners.length], [2, 0]);
  document.visibilityState = "hidden";
  becomesVisible();
  assert.equal(sent.length, 2, "hidden and seen again");
});

test("only the published site counts: a local build, a preview and a copy on another host send nothing", async () => {
  for (const host of ["localhost", "127.0.0.1", "192.168.1.20", "someone.github.io", `${PUBLISHED}.example`, `www.${PUBLISHED}`]) {
    const { countVisit, countView, countEvent, counting } = await page({ host, views: VIEWS });
    countVisit(site, "list");
    countView(site, "list");
    countEvent(site, "something-done");
    assert.equal(sent.length, 0, host);
    assert.deepEqual(counting(), { visits: false, views: false }, host);
  }
});

test("inside a frame nothing is sent", async () => {
  const { countVisit, countView, countEvent, counting } = await page({ framed: true, views: VIEWS });
  countVisit(site, "list");
  countView(site, "list");
  countEvent(site, "something-done");
  assert.equal(sent.length, 0);
  assert.deepEqual(counting(), { visits: false, views: false });
});

test("without a count address nothing is sent, and a second address alone counts nothing", async () => {
  for (const visits of ["", null])
    for (const views of ["", VIEWS]) {
      const { countVisit, countView, countEvent, counting } = await page({ visits, views });
      countVisit(site, "list");
      countView(site, "list");
      countEvent(site, "something-done");
      assert.equal(sent.length, 0);
      assert.deepEqual(counting(), { visits: false, views: false });
    }
});

test("a counter that cannot be reached, and a browser that cannot send, change nothing for the page", async () => {
  const unreachable = await page({ views: VIEWS });
  fetchDoes = "rejects";
  unreachable.countVisit(site, "list");
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(sent.length, 2, "each is tried once");
  assert.deepEqual(unhandled, []);

  const cannot = await page({ views: VIEWS });
  fetchDoes = "throws";
  assert.doesNotThrow(() => cannot.countVisit(site, "list"));
  assert.equal(sent.length, 0);
});

test("one page sends the counter no more in a second than it takes", async () => {
  const now = Date.now;
  let clock = 1_000_000;
  Date.now = () => clock;
  try {
    const { countVisit, countView } = await page({ views: VIEWS });
    countVisit(site, "list");
    for (let i = 0; i < 6; i++) countView(site, "list");
    assert.equal(sent.length, 4, "the visit, its view, and two more views");
    clock += 999;
    countView(site, "list");
    assert.equal(sent.length, 4, "still inside the second");
    clock += 1;
    for (let i = 0; i < 6; i++) countView(site, "list");
    assert.equal(sent.length, 8, "the next second");
  } finally {
    Date.now = now;
  }
});

// ---- What the page says

const WITH_VIEWS =
  "Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.";
const VISITS_ALONE =
  "Every visit is counted without cookies by GoatCounter, with the site you came from and your country. That count stores nothing in your browser.";

test("the page says what is counted where a count is sent, and nothing of a count where none is", async () => {
  const says = async (browser) => {
    const { countLine, counting } = await page(browser);
    return [counting(), countLine(t)];
  };
  assert.deepEqual(await says({}), [{ visits: true, views: false }, VISITS_ALONE]);
  assert.deepEqual(await says({ views: VIEWS }), [{ visits: true, views: true }, WITH_VIEWS]);
  assert.deepEqual(await says({ views: null }), [{ visits: true, views: false }, VISITS_ALONE]);
  for (const nothing of [{ visits: "" }, { visits: null }, { visits: "", views: VIEWS }, { host: "localhost" }, { host: "someone.github.io", views: VIEWS }, { framed: true }])
    assert.deepEqual(await says(nothing), [{ visits: false, views: false }, null], JSON.stringify(nothing));
});

test("each sentence is one line of at most 25 words, and only the one for page views names a page view", () => {
  for (const sentence of [WITH_VIEWS, VISITS_ALONE]) assert.ok(sentence.split(" ").length <= 25, sentence);
  assert.match(WITH_VIEWS, /a page view/);
  assert.doesNotMatch(VISITS_ALONE, /page view/);
  // Both are texts of the lookup, written out where they are looked up.
  const source = read("src/count/count.mjs");
  for (const sentence of [WITH_VIEWS, VISITS_ALONE]) assert.ok(source.includes(`t(${JSON.stringify(sentence)})`), sentence);
});

// ---- The sender's own text

test("the sender reads nothing of a visitor's own: no address, no title, no cookie, no storage", () => {
  const source = read("src/count/count.mjs");
  const uses = (thing) => [...new Set([...source.matchAll(new RegExp(`\\b${thing}\\.(\\w+)`, "g"))].map((match) => match[1]))].sort();
  // Of the page's address: the host name, and the origin to tell a sister
  // site from another host.
  assert.deepEqual(uses("location"), ["hostname", "origin"]);
  assert.deepEqual(uses("document"), ["addEventListener", "querySelector", "referrer", "removeEventListener", "visibilityState"]);
  assert.deepEqual(uses("navigator"), ["webdriver"]);
  assert.doesNotMatch(source, /cookie\s*=|Storage|indexedDB|caches\b|sendBeacon|new Image|\.title\b|\.search\b|\.hash\b|\.href\b/);
  // No parameter of the counter's but the stable ones: the path, the
  // referrer, the mark of an event and the mark of an automated browser.
  assert.doesNotMatch(source, /\b(ns|q|t|s|rnd)\s*:/);
});

// ---- This site

const html = read("public/index.html");
const lineOf = (name) => [...html.matchAll(new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"\\s*/>`, "g"))].map((match) => match[1]);

test("the count address stands in one place, the page, and is this site's", (t) => {
  // One line, or none: taking the line out switches the count off, and nothing else has to change.
  const visits = lineOf("count-visits");
  assert.ok(visits.length <= 1, "at most one line holds the address");
  for (const address of visits) assert.equal(address, VISITS);
  if (!visits.length) t.diagnostic("public/index.html holds no count address: the site counts nothing");
  const set = [...visits, ...lineOf("count-views")].filter(Boolean);
  assert.equal(html.split("goatcounter.com").length - 1, set.length, "the counter's host is named in public/index.html only where an address is set");
  const sources = (dir) =>
    readdirSync(url(dir), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? sources(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]));
  const named = sources("src").filter((path) => /\.(js|jsx|mjs|json|css)$/.test(path) && /goatcounter\.com/i.test(read(path)));
  assert.deepEqual(named, [], "no file of the app holds a count address");
});

test("the second count address is empty, or the one all the card searches share", (t) => {
  // Its line is where page views are switched on: empty, nothing is sent for a view; with the
  // address, every page load sends its view there. No other address may stand in it.
  const views = lineOf("count-views");
  assert.ok(views.length <= 1, "at most one line holds it");
  for (const address of views.filter(Boolean)) assert.equal(address, VIEWS);
  assert.notEqual(VIEWS, VISITS);
  t.diagnostic(views.some(Boolean) ? "page views are counted" : "the second count address is empty: page views are not counted");
});

test("the app counts the visit once, under this site's name", () => {
  const calls = [...read("src/App.js").matchAll(/\bcountVisit\(([^)]*)\)/g)].map((match) => match[1]);
  assert.deepEqual(calls, [`"${site}", "list"`]);
});

test("the page loads no script of the counter's, or of anyone's but the site's own", () => {
  assert.doesNotMatch(html, /<script/i);
});

test("the built page loads its scripts from the site alone, and its code holds no count address", { skip: !existsSync(url("build/index.html")) && "no build/ yet" }, () => {
  const built = read("build/index.html");
  const scripts = [...built.matchAll(/<script[^>]*\bsrc="([^"]*)"/g)].map((match) => match[1]);
  assert.ok(scripts.length > 0);
  for (const src of scripts) assert.ok(src.startsWith(`/${site}/static/js/`), src);
  assert.equal(built.split("goatcounter.com").length - 1, [...lineOf("count-visits"), ...lineOf("count-views")].filter(Boolean).length);
  for (const file of readdirSync(url("build/static/js")).filter((name) => name.endsWith(".js")))
    assert.doesNotMatch(read(`build/static/js/${file}`), /goatcounter\.com/i, file);
});
