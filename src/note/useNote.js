// What a note needs from the page (src/note/note.mjs has the rule for when
// one is shown): the pointer and the keyboard on its ⓘ, Escape, a press
// somewhere else, and where its box goes. One part for every note of the
// site, so that each opens, closes and is read the same way: the ⓘ is a
// button with a name and a state, and the box is said from a place that
// was empty, once, when it is shown.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { useMediaQuery } from "@mui/material";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { IN_PLACE, noteAfter } from "./note.mjs";

// How long after the pointer came to the ⓘ the box is shown, and how long
// after it has left the thing the note belongs to the box stays: long
// enough to cross the gap to a box that floats beside it.
const SHOW_AFTER = 120;
const HIDE_AFTER = 250;

// The floating box: under what it belongs to, at its right end; above it
// where there is no room below. It is drawn where the ⓘ is in the page, so
// that the keyboard goes from the ⓘ straight into it, and is placed
// against the window, so that no edge around it cuts it off. On a window
// too low for a box either under or above, the box is moved into the
// window and then lies over what it belongs to.
export const PLACING = { strategy: "fixed" };
const EDGE = 8;
export const MODIFIERS = [
  { name: "offset", options: { offset: [0, 4] } },
  { name: "flip", options: { fallbackPlacements: ["top-end"], padding: EDGE, altBoundary: false } },
  { name: "preventOverflow", options: { padding: EDGE, altBoundary: false, altAxis: true, tether: false } },
];

const stop = (timer) => {
  clearTimeout(timer.current);
  timer.current = null;
};

/** Whether `element` is the ⓘ, or in it, or in the box the ⓘ opened. */
const inNote = (mark, box, element) =>
  !!element && (mark.current.contains(element) || !!box.current?.contains(element));

/** Whether the point `x`, `y` of the window is in `area`. */
const holds = (area, x, y) => !!area && x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;

/** Whether the keyboard brought the focus to `element` (a press with a
 * mouse or a finger also gives a button the focus). */
function byKeyboard(element) {
  try {
    return element.matches(":focus-visible");
  } catch {
    // A browser without :focus-visible: every focus counts.
    return true;
  }
}

/** The state of the notes of one list: which note is shown, if any,
 * `tell(what, id)` for what happens to the note of `id`, and the pointer,
 * for each note to watch. */
export function useNotes() {
  const [shown, setShown] = useState(null);
  const tell = useCallback((what, id) => setShown((now) => noteAfter(now, what, id)), []);
  // A note that opens in a list moves the page, and so does a scroll: an
  // ⓘ slides away from under a pointer at rest, or under one. The browser
  // then says that the pointer has left the one thing and has come to
  // another. Taken at its word, a note that the pointer opened would shut,
  // come back under the pointer and open again, in turns. So the pointer
  // opens and ends a look only by moving: each note is told (`moved`) when
  // the pointer has moved to another place of the window, and (`gone`)
  // when it has left the window.
  const pointer = useRef({ at: null, watchers: new Set() });
  useEffect(() => {
    const state = pointer.current;
    const onMove = (event) => {
      if (state.at && state.at.x === event.clientX && state.at.y === event.clientY) return;
      state.at = { x: event.clientX, y: event.clientY };
      state.watchers.forEach((watcher) => watcher.moved(event));
    };
    const onGone = (event) => state.watchers.forEach((watcher) => watcher.gone(event));
    const page = document.documentElement;
    document.addEventListener("pointermove", onMove, true);
    page.addEventListener("pointerleave", onGone);
    return () => {
      document.removeEventListener("pointermove", onMove, true);
      page.removeEventListener("pointerleave", onGone);
    };
  }, []);
  return { shown, tell, pointer };
}

/**
 * One note of a list.
 * @param id       whose note it is
 * @param notes    what useNotes gave the list
 * @param floating the box floats over the page on every window: what the
 *   note belongs to has no place for a box to stand in
 * @param beside   for a note in a list of rows: whether the pointer of an
 *   event that is on neither the thing nor its note is still with it
 * @returns `open` and `pinned` (opened on purpose); `inPlace`: the box
 *   stands in the list and does not float; `item`, a ref for what the note
 *   belongs to; `mark`, what the ⓘ's button takes; `region`, the id of the
 *   place the box is said from; `box`, what the box takes
 */
export function useNote(id, notes, { floating = false, beside = null } = {}) {
  const { shown, tell, pointer } = notes;
  const open = !!shown && shown.id === id;
  const pinned = open && shown.pinned;
  const forFinger = useMediaQuery(IN_PLACE, { noSsr: true });
  const inPlace = forFinger && !floating;
  const item = useRef(null);
  const mark = useRef(null);
  const box = useRef(null);
  const showing = useRef(null);
  const hiding = useRef(null);
  // Whether the pointer was with the thing when it last moved, whether it
  // has had the note from the ⓘ since it came to it, and where the ⓘ stood
  // when the pointer opened the note.
  const within = useRef(false);
  const asked = useRef(false);
  const home = useRef(null);
  const region = useId();

  useEffect(() => () => [showing, hiding].forEach(stop), []);
  useEffect(() => {
    if (!open) home.current = null;
  }, [open]);

  const showSoon = () => {
    showing.current = setTimeout(() => {
      showing.current = null;
      asked.current = true;
      // Where the ⓘ stands now, with the pointer on it or on its press area.
      const place = mark.current.getBoundingClientRect();
      const { x, y } = pointer.current.at;
      home.current = {
        left: Math.min(place.left, x),
        right: Math.max(place.right, x),
        top: Math.min(place.top, y),
        bottom: Math.max(place.bottom, y),
      };
      tell("hover", id);
    }, SHOW_AFTER);
  };
  const hideSoon = () => {
    stop(hiding);
    hiding.current = setTimeout(() => {
      hiding.current = null;
      tell("unhover", id);
    }, HIDE_AFTER);
  };

  // Whether the pointer of `event` is with the thing: on it or its note,
  // where the ⓘ stood when the pointer opened the note, or beside it as
  // the list sees it. A note that opens in a list moves the thing, and the
  // pointer that opened it is then in one of the last two places.
  const withIt = (event) =>
    item.current.contains(event.target) ||
    !!box.current?.contains(event.target) ||
    holds(home.current, event.clientX, event.clientY) ||
    (!!beside && beside(event, item.current));

  // The pointer, a mouse's: a finger has none that rests, it opens the note
  // with a tap. Moving on the ⓘ shows the note after a moment, once: a
  // note that Escape has shut stays shut until the pointer has been off
  // the ⓘ. A note that is only looked at ends soon after the pointer has
  // moved from the thing to somewhere else, or has left the window.
  useEffect(() => {
    const watchers = pointer.current.watchers;
    const leave = () => {
      if (!within.current) return;
      within.current = false;
      hideSoon();
    };
    const watcher = {
      moved(event) {
        if (event.pointerType === "touch") return;
        if (!mark.current.contains(event.target)) {
          stop(showing);
          asked.current = false;
        } else if (!open && !showing.current && !asked.current) showSoon();
        if (withIt(event)) {
          within.current = true;
          stop(hiding);
        } else leave();
      },
      gone(event) {
        if (event.pointerType === "touch") return;
        stop(showing);
        asked.current = false;
        leave();
      },
    };
    watchers.add(watcher);
    return () => {
      watchers.delete(watcher);
    };
  });

  const leftByFocus = (event) => {
    // Not when the focus went from the ⓘ into the box or back, and not
    // when the whole window lost it (another tab, a link that was opened).
    if (inNote(mark, box, event.relatedTarget) || !document.hasFocus()) return;
    tell(inPlace ? "unfocus" : "away", id);
  };

  // While the note is shown, Escape closes it and nothing else: a dialog
  // under it stays open. A press anywhere else closes a box that floats. A
  // note that stands in a list stays: closing it would move the list
  // under the finger, between its touch and its tap.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (box.current?.contains(document.activeElement)) mark.current.focus();
      tell("escape", id);
    };
    const onPress = (event) => {
      if (!inPlace && !inNote(mark, box, event.target)) tell("away", id);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPress, true);
    };
  }, [open, inPlace, id, tell]);

  // A note opened on purpose in a list is brought into view, where what
  // holds the list has to scroll for it.
  useEffect(() => {
    if (pinned && inPlace) box.current?.scrollIntoView?.({ block: "nearest" });
  }, [pinned, inPlace]);

  return {
    open,
    pinned,
    inPlace,
    item,
    region,
    mark: {
      ref: mark,
      "aria-expanded": open,
      "aria-controls": region,
      onClick: () => {
        stop(showing);
        tell("press", id);
      },
      // Also when the page has moved the ⓘ away from under the pointer.
      onPointerLeave: () => stop(showing),
      onFocus: (event) => byKeyboard(event.target) && tell("focus", id),
      onBlur: leftByFocus,
    },
    box: { ref: box, tabIndex: -1, onBlur: leftByFocus },
  };
}
