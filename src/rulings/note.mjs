// The note beside each ruling: a small ⓘ that says what the ruling's text
// is (a summary of the publisher's answer, drafted with a language model)
// and hands over the links to the answer itself. This file holds the rule
// for when a note is shown, its words, and what counts as a link to the
// publisher's site. Pure functions with no React, so `npm run test:data`
// can test them in Node; src/rulings/RulingItem.jsx draws the note.
//
// The same file in wyrmsearch and finsearch (test/ruling-note.test.mjs pins
// its checksum).
import { translator } from "../i18n/i18n.mjs";

const english = translator(null);

// ---- When a note is shown
//
// At most one note is shown at a time. `shown` is null, or
// `{ id, pinned }`: the ruling whose note it is, and whether it was opened
// on purpose (a click, a tap, Enter or Space) or is only looked at (the
// pointer rests on the ⓘ, or the keyboard has reached it).
//
//   hover, focus      show the note as a look, unless one was opened on purpose
//   unhover, unfocus  end a look
//   press             opens the note on purpose; a second press closes it
//   escape, away      close the note, however it was opened
//
// A note that was opened on purpose stays while the pointer wanders, so
// that a finger or a slow hand reaches the links in it. "away" is a press
// somewhere else, or the keyboard leaving the note. The page tells of it
// only where the note is a box that floats over the list: a note that
// stands in the list would move what the finger is about to press.

/** What is shown after `what` happened to the note of the ruling `id`. */
export function noteAfter(shown, what, id) {
  const mine = !!shown && shown.id === id;
  switch (what) {
    case "hover":
    case "focus":
      return mine || (shown && shown.pinned) ? shown : { id, pinned: false };
    case "unhover":
    case "unfocus":
      return mine && !shown.pinned ? null : shown;
    case "press":
      return mine && shown.pinned ? null : { id, pinned: true };
    case "escape":
    case "away":
      return mine ? null : shown;
    default:
      return shown;
  }
}

/** Where a note stands in the list, between its ruling's text and links,
 * and not as a box over the list: on a touch screen and on a narrow
 * window. The same windows on which the ⓘ takes a finger's press
 * (RulingItem.css). */
export const IN_PLACE = "(pointer: coarse), (max-width: 699.98px)";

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
