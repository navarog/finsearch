// A note: a small ⓘ beside something on the page, and the box it opens,
// which says what that thing is. The rulings have one each (src/rulings),
// and a card has one where a language shows texts that are not the
// printed edition's (src/i18n/TranslationNote.jsx). This file holds the
// rule for when a note is shown, the same for both. Pure functions with
// no React, so `npm run test:data` can test them in Node; src/note/useNote.js
// is the part that listens to the pointer and the keyboard.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).

// At most one note of a list is shown at a time. `shown` is null, or
// `{ id, pinned }`: whose note it is, and whether it was opened on purpose
// (a click, a tap, Enter or Space) or is only looked at (the pointer rests
// on the ⓘ, or the keyboard has reached it).
//
//   hover, focus      show the note as a look, unless one was opened on purpose
//   unhover, unfocus  end a look
//   press             opens the note on purpose; a second press closes it
//   escape, away      close the note, however it was opened
//
// A note that was opened on purpose stays while the pointer wanders, so
// that a finger or a slow hand reaches what is in it. "away" is a press
// somewhere else, or the keyboard leaving the note. The page tells of it
// only where the note is a box that floats over the page: a note that
// stands in a list would move what the finger is about to press.

/** What is shown after `what` happened to the note of `id`. */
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

/** Where a ⓘ takes a finger's press, and where a note that has a place in
 * a list stands there and not as a box over it: on a touch screen and on
 * a narrow window. */
export const IN_PLACE = "(pointer: coarse), (max-width: 699.98px)";
