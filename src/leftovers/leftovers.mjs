// What the site left in a visitor's browser while it used Google Analytics,
// and removes at the visitor's next visit. Until 12 December 2026 the page
// asked whether Google Analytics may count the visit. The answer was kept in
// localStorage under `<site>.analytics-choice`, and after a yes Google's tag
// wrote cookies of its own. The site no longer asks and loads no tag, so
// nothing reads either any more.
//
// Removed, each time the page loads:
// - the entry `<site>.analytics-choice` of localStorage, whatever it holds.
//   This site's own name alone: the card searches share one host, and so one
//   localStorage, and a sister site's entry is that site's to remove.
// - the cookies of Google's tag, by name: `_ga`, every `_ga_<id>`, `_gid` and
//   every name that begins with `_gat`. They lie on the path `/` of the host,
//   where the tag wrote them and which every site of the host shares: a
//   cookie of that path cannot be told by the site it was written for. So
//   the first of the sites a visitor opens removes them all, a sister
//   site's among them.
//
// No mark is kept that this was done. Each page load looks, and removes what
// it finds; after the first time that is nothing, and then nothing is written
// and nothing is removed. A language the visitor chose (src/i18n/visitor.js)
// is not touched.
//
// These lines may go two years after the change that brought them went live:
// that is the life Google's tag gave its cookies (two years, as remembered;
// not checked), and the entry of localStorage has no end of its own, so its
// line goes the same day. CLAUDE.md names the day.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/count-pins.test.mjs pins it).

/** The name the answer was kept under in localStorage, for `site`. */
export const answerName = (site) => `${site}.analytics-choice`;

/** Whether `name` is a cookie of Google's tag. */
export const isTagCookie = (name) => name === "_ga" || name === "_gid" || name.startsWith("_ga_") || name.startsWith("_gat");

/** The names in `cookies`, as `document.cookie` gives them, that are cookies
 * of Google's tag; each once. */
export const tagCookies = (cookies) => [
  ...new Set(
    String(cookies ?? "")
      .split(";")
      .map((cookie) => cookie.split("=")[0].trim())
      .filter(isTagCookie)
  ),
];

/** What is written to `document.cookie` to remove the cookie `name` from the
 * path `/` of `host`: once for each form of the domain a cookie can have been
 * written with (none, the host, the host with a dot before it). */
export const removals = (name, host) =>
  ["", `; domain=${host}`, `; domain=.${host}`].map((domain) => `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`);

/** Called once by the app, with the site's name, when the page loads. */
export function removeLeftovers(site) {
  try {
    const name = answerName(site);
    if (window.localStorage.getItem(name) !== null) window.localStorage.removeItem(name);
  } catch {
    // No storage: nothing was kept there.
  }
  try {
    for (const name of tagCookies(document.cookie)) for (const removal of removals(name, window.location.hostname)) document.cookie = removal;
  } catch {
    // No cookies to read: none to remove.
  }
}
