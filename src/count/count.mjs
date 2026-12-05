// Counts a visit without cookies, at GoatCounter, and says so. Writes nothing in the browser. Of
// this page's address it reads the host name alone, to tell the published site from a local build,
// a preview or a copy on another host; of the page a visitor came from it passes on the host alone.
// It reads no search, no filter, no fragment and no title, and loads no script of the counter's.
//
// The count addresses are lines of public/index.html, one <meta> tag each:
//   count-visits  this site's own GoatCounter site, with "Sessions" on. The same browser name behind
//                 the same internet address is counted once for a path in eight hours, so `/` is
//                 the visit.
//   count-views   one GoatCounter site with "Sessions" off, shared by the card searches. There every
//                 request is counted, so a view is a view and an event is an event; every name sent
//                 there begins with the site's own. (GoatCounter 2.7.0 has no parameter that does
//                 this on the first site.)
// Without the first address nothing is counted and the page says nothing of a count. Without the
// second, visits are counted, and nothing is sent for a view or an event.
//
// The same file in wyrmsearch, finsearch and expeditions (test/consent.test.mjs pins it).
const LIVE = "navarog.github.io";
const SITES = ["wingsearch", "wyrmsearch", "finsearch", "expeditions", "eversearch"];
// What the counter takes from one browser in a second (measured on GoatCounter 2.7.0). One more is
// refused, and the browser then writes an error to its console; so one more is not sent.
const LIMIT = 4;
const sentAt = [];
let visited = false;                           // the visit is counted once for each page load

const addressOf = (name) => document.querySelector(`meta[name="${name}"]`)?.content || "";

function cameFrom(own) {                       // a host, never a page
  let from;
  try { from = new URL(document.referrer); } catch { return ""; }        // none given
  if (from.origin !== window.location.origin) return `${from.protocol}//${from.host}`;
  const first = from.pathname.split("/")[1];
  if (first === own) return "";                // this site itself: a reload, a link opened in a new tab
  return SITES.includes(first) ? `${from.origin}/${first}/` : from.origin;   // a sister site, by its name
}

const sends = (countAddress) =>
  !!countAddress                               // an address is set
  && window.location.hostname === LIVE         // only the published site counts
  && window === window.parent;                 // not inside a frame

function send(countAddress, fields) {
  if (!sends(countAddress)) return;
  const now = Date.now();
  while (sentAt.length && now - sentAt[0] >= 1000) sentAt.shift();
  if (sentAt.length >= LIMIT) return;
  sentAt.push(now);
  try {
    const query = new URLSearchParams(fields);
    if (navigator.webdriver) query.set("b", "153");   // an automated browser says so; it is not counted
    fetch(`${countAddress}?${query}`, {
      method: "POST", mode: "no-cors", keepalive: true, cache: "no-store",
      credentials: "omit",             // no cookie is sent, and none in the answer is kept
      referrerPolicy: "no-referrer",   // no Referer header: the page's address does not travel
    }).catch(() => {});                // a counter that is down or blocked changes nothing for the visitor
  } catch {
    // A browser that cannot send it: the visit is not counted, and the page works.
  }
}

/** What this page counts: `visits`, and `views` where there is a second address. Both are false on
 * a local build, on a copy under another host name, inside a frame and without a count address. */
export function counting() {
  const visits = sends(addressOf("count-visits"));
  return { visits, views: visits && sends(addressOf("count-views")) };
}

/** What the page says about the count, in the question and in the footer: one sentence of the
 * lookup `t` (src/i18n) for what is counted, and null where nothing is. */
export function countLine(t) {
  const { visits, views } = counting();
  if (!visits) return null;
  return views
    ? t("Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.")
    : t("Every visit is counted without cookies by GoatCounter, with the site you came from and your country. That count stores nothing in your browser.");
}

// To the second address, and only where there is one. The name begins with the site's own.
const named = (own, name) => {
  if (counting().views) send(addressOf("count-views"), { p: `${own}-${name}`, e: "true" });
};

/** A view of one kind of page: counted every time, where page views are counted. */
export const countView = (own, kind) => named(own, `view-${kind}`);

/** Something that happened on the page, by a fixed name: counted every time, where page views are. */
export const countEvent = (own, name) => named(own, name);

/** The visit, and the first view with it: once for each page load, when the page is first seen.
 * `own` is this site's name in its address, `kind` the kind of page that was opened. */
export function countVisit(own, kind) {
  if (visited) return;                                     // a second call in one page load does nothing
  visited = true;
  const seen = () => {
    if (document.visibilityState !== "visible") return;    // not while the page is hidden
    document.removeEventListener("visibilitychange", seen);
    const r = cameFrom(own);
    send(addressOf("count-visits"), r ? { p: "/", r } : { p: "/" });
    countView(own, kind);
  };
  document.addEventListener("visibilitychange", seen);
  seen();
}
