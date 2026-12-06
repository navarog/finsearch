// One ruling of the list in the rulings dialog: its text, the note beside
// it and its source links.
//
// The note is a small ⓘ at the ruling's top right corner. The pointer
// resting on it, the keyboard reaching it, a click or a tap shows a box
// that says the text is a summary of the publisher's answer, drafted with
// a language model, and that the answer itself is at the source, with the
// ruling's source links in the box as well.
//
// The box covers neither the text it belongs to nor the links under it. On
// a touch screen and on a narrow window it stands in the list, between the
// ruling's text and its links, and moves the rest down: a phone has no room
// for a box beside a long ruling. On a wide window with a mouse it floats
// under its ruling, or above it where there is no room below.
// src/rulings/note.mjs holds the rule for when the note is shown, and its
// words.
//
// Every text goes through the lookup (src/i18n/i18n.mjs), each sentence
// whole. The same file in wyrmsearch and finsearch
// (test/ruling-note.test.mjs pins its checksum).
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Popper, useMediaQuery } from "@mui/material";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import "./RulingItem.css";
import { IN_PLACE, markName, noteAfter, noteSentences } from "./note.mjs";
import { useT } from "../i18n/language";

// How long after the pointer came to the ⓘ the box is shown, and how long
// after it has left the ruling the box stays: long enough to cross the gap
// between a ruling and a box that floats under it.
const SHOW_AFTER = 120;
const HIDE_AFTER = 250;

// The floating box: under the ruling, at its right end like the ⓘ; above
// it where there is no room below. It is drawn inside the dialog, so that
// the keyboard goes from the ⓘ straight to the links in it, and is placed
// against the window, so that the dialog's own edges do not cut it off. On
// a window too low for a box either under or above its ruling the box is
// moved into the window and then lies over its ruling, whose links it
// repeats.
const PLACING = { strategy: "fixed" };
const EDGE = 8;
const MODIFIERS = [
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

/** The state of the notes of one list of rulings: which note is shown, if
 * any, `tell(what, id)` for what happens to the note of a ruling, and the
 * pointer, for the rulings to watch. */
export function useRulingNotes() {
  const [shown, setShown] = useState(null);
  const tell = useCallback((what, id) => setShown((now) => noteAfter(now, what, id)), []);
  // A note that opens in the list moves the page, and so does a scroll of
  // the dialog: an ⓘ slides away from under a pointer at rest, or under
  // one. The browser then says that the pointer has left the one thing and
  // has come to another. Taken at its word, a note that the pointer opened
  // would shut, come back under the pointer and open again, in turns. So
  // the pointer opens and ends a look only by moving: each ruling is told
  // (`moved`) when the pointer has moved to another place of the window,
  // and (`gone`) when it has left the window.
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

/** A ruling's source links: the label, then who answered and when, as the
 * source has them. In the list every link takes the keyboard; the note
 * says which of its own do. */
export function SourceLinks({ sources, tabIndex }) {
  const t = useT();
  /* The colon stays here: the label, the colon, the space, the name and
     the date are the pieces the page was put together from before, and
     only from the same pieces is the line under the link drawn to the
     pixel as it was (see t.rich in src/i18n/i18n.mjs). A language that
     writes another colon needs the line as one text; see README,
     "Languages". */
  return sources.map((source, index) => (
    <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" tabIndex={tabIndex}>
      {index === 0 ? t("Source") : t("Source {number}", { number: index + 1 })}:{" "}
      {source.author}
      {source.date ? `, ${source.date}` : ""}
    </a>
  ));
}

/**
 * @param ruling  `{ id, sources }`, as src/assets/rulings.json has it
 * @param text    the ruling's text in the language shown
 * @param number  its place in the list, from 1, and `count`, how many the list has
 * @param notes   what useRulingNotes gave the list
 */
export function RulingItem({ ruling, text, number, count, notes }) {
  const t = useT();
  const { shown, tell, pointer } = notes;
  const id = ruling.id;
  const open = !!shown && shown.id === id;
  const pinned = open && shown.pinned;
  const inPlace = useMediaQuery(IN_PLACE, { noSsr: true });
  const item = useRef(null);
  const mark = useRef(null);
  const box = useRef(null);
  const showing = useRef(null);
  const hiding = useRef(null);
  // Whether the pointer was with this ruling when it last moved, whether
  // it has had the note from the ⓘ since it came to it, and where the ⓘ
  // stood when the pointer opened the note.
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

  // Whether the pointer of `event` is with this ruling: on the ruling or
  // its note, beside them in the dialog (the ⓘ stands half in the dialog's
  // margin), or where the ⓘ stood when the pointer opened the note. A note
  // that opens in the list moves the ruling, and the pointer that opened
  // it is then in one of the last two places, not on the ruling.
  const withRuling = (event) => {
    if (item.current.contains(event.target) || holds(home.current, event.clientX, event.clientY)) return true;
    const row = item.current.getBoundingClientRect();
    const paper = item.current.closest('[role="dialog"]');
    return event.clientY >= row.top && event.clientY <= row.bottom && (!paper || paper.contains(event.target));
  };

  // The pointer, a mouse's: a finger has none that rests, it opens the note
  // with a tap. Moving on the ⓘ shows the note after a moment, once: a
  // note that Escape has shut stays shut until the pointer has been off
  // the ⓘ. A note that is only looked at ends soon after the pointer has
  // moved from the ruling to somewhere else, or has left the window.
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
        if (withRuling(event)) {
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

  // While the note is shown, Escape closes it and nothing else: the dialog
  // under it stays open. A press anywhere else closes a box that floats. A
  // note that stands in the list stays: closing it would move the list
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

  // A note opened on purpose in the list is brought into view, where the
  // dialog has to scroll for it.
  useEffect(() => {
    if (pinned && inPlace) box.current?.scrollIntoView?.({ block: "nearest" });
  }, [pinned, inPlace]);

  const [summary, where] = noteSentences(ruling.sources.length, t);
  const words = (
    <>
      <p>{summary}</p>
      <p>{where}</p>
      {/* The links of a note that is only looked at are for the pointer:
          the keyboard goes on to the same links under the ruling. Opened
          on purpose, the note's links take it too. */}
      <p className="ruling-note-links">
        <SourceLinks sources={ruling.sources} tabIndex={pinned ? undefined : -1} />
      </p>
    </>
  );
  return (
    <li ref={item} className="ruling">
      <p>{text}</p>
      <button
        type="button"
        ref={mark}
        className="ruling-note-mark"
        aria-label={markName(number, count, t)}
        aria-expanded={open}
        aria-controls={region}
        onClick={() => {
          stop(showing);
          tell("press", id);
        }}
        // Also when the page has moved the ⓘ away from under the pointer.
        onPointerLeave={() => stop(showing)}
        onFocus={(event) => byKeyboard(event.target) && tell("focus", id)}
        onBlur={leftByFocus}
      >
        <InfoOutlinedIcon fontSize="inherit" aria-hidden="true" />
      </button>
      {/* Always there and empty while the note is shut, so that a screen
          reader says the note once, when it is shown: the box is not the
          button's description as well. */}
      <div id={region} role="status" className="ruling-note-region">
        {open && inPlace && (
          <div ref={box} className="ruling-note ruling-note-in-place" tabIndex={-1} onBlur={leftByFocus}>
            {words}
          </div>
        )}
        {open && !inPlace && (
          <Popper
            open
            anchorEl={item.current}
            placement="bottom-end"
            disablePortal
            popperOptions={PLACING}
            modifiers={MODIFIERS}
            role={undefined}
            ref={box}
            className="ruling-note ruling-note-floating"
            tabIndex={-1}
            onBlur={leftByFocus}
          >
            {words}
          </Popper>
        )}
      </div>
      <p className="rulings-sources">
        <SourceLinks sources={ruling.sources} />
      </p>
    </li>
  );
}
