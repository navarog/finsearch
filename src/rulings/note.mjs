// The note beside each ruling: a small ⓘ that says what the ruling's text
// is (a summary of the publisher's answer, drafted with a language model)
// and hands over the links to the answer itself. This file holds the
// note's words and what counts as a link to the publisher's site; the rule
// for when a note is shown is the one of every note (src/note/note.mjs).
// Pure functions with no React, so `npm run test:data` can test them in
// Node; src/rulings/RulingItem.jsx draws the note.
//
// The same file in wyrmsearch and finsearch (test/ruling-note.test.mjs pins
// its checksum).
import { translator } from "../i18n/i18n.mjs";

const english = translator(null);

// ---- When a note is shown
//
// The rule is the same for every note of the site, and so are the windows
// on which a ruling's note stands in the list, between its ruling's text
// and links, and not as a box over the list: src/note/note.mjs.
export { IN_PLACE, noteAfter } from "../note/note.mjs";

// ---- The words
//
// Every function that says something takes the lookup `t` of the language
// shown (src/i18n/i18n.mjs) as its last argument and says it in English
// without one. A sentence is one text of the lookup, whole. A ruling rests
// on one answer or on several, and the sentences say which.

/** The name of a ruling's ⓘ, for those who cannot see it: the ruling `number` of `count` in its list. */
export const markName = (number, count, t = english) =>
  count > 1 ? t("About this summary (ruling {number} of {count})", { number, count }) : t("About this summary");

/** The note's two sentences, for a ruling with `sources` sources. The links follow the second. */
export const noteSentences = (sources, t = english) => [
  t.plural(
    sources,
    "This text is a summary of Stonemaier Games' answer, drafted with a language model.",
    "This text is a summary of Stonemaier Games' answers, drafted with a language model."
  ),
  t.plural(sources, "The answer itself is at the source:", "The answers themselves are at the sources:"),
];

// ---- The links
//
// A link is judged by its form and is never opened. The publisher answers
// rules questions in the comments under its pages, so a source is either
// one comment (the page's address ends in "#comment-" and the comment's
// number) or a page as a whole.

/** The publisher's site: the one host a ruling's source may be on. */
export const PUBLISHER_HOST = "stonemaiergames.com";

/** What `url` is a link to: "comment" (one answer), "page" (a page of the
 * publisher's as a whole), or null when it is no link to the publisher's
 * site. */
export function sourceKind(url) {
  let link;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.protocol !== "https:" || link.hostname !== PUBLISHER_HOST) return null;
  if (link.port || link.username || link.password) return null;
  // As it is written, so that a link that only reads like one is none.
  if (link.href !== url) return null;
  if (/^#comment-\d+$/.test(link.hash)) return "comment";
  return link.hash || link.search ? null : "page";
}
