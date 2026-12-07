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
// src/rulings/note.mjs holds its words. When it is shown, and what the
// pointer and the keyboard do to it, is what every note of the site does
// (src/note/).
//
// A ruling that is shown in another language than English has the words
// "English original" under it, a button: one press shows the English text
// beneath the translation, and says that the English text is the one that
// counts. Its note says the same and has the button that opens the form
// for a better translation, filled with the ruling's id (README,
// "Languages"). A ruling shown in English has neither.
//
// Every text goes through the lookup (src/i18n/i18n.mjs), each sentence
// whole. The same file in wyrmsearch and finsearch
// (test/ruling-note.test.mjs pins its checksum).
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Popper } from "@mui/material";
import { useId, useState } from "react";
import "./RulingItem.css";
import { markName, noteSentences } from "./note.mjs";
import { MODIFIERS, PLACING, useNote } from "../note/useNote";
import Correction from "../i18n/Correction";
import { useT } from "../i18n/language";

/** The state of the notes of one list of rulings: at most one is shown at
 * a time (src/note/useNote.js). */
export { useNotes as useRulingNotes } from "../note/useNote";

// Whether the pointer of `event` is beside the ruling `item` in the
// dialog: the ⓘ stands half in the dialog's margin, so a pointer level
// with the ruling is still with it.
function besideRuling(event, item) {
  const row = item.getBoundingClientRect();
  const paper = item.closest('[role="dialog"]');
  return event.clientY >= row.top && event.clientY <= row.bottom && (!paper || paper.contains(event.target));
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
 * @param ruling  `{ id, text, sources }`, as src/assets/rulings.json has it
 * @param text    the ruling's text in the language shown
 * @param number  its place in the list, from 1, and `count`, how many the list has
 * @param notes   what useRulingNotes gave the list
 */
export function RulingItem({ ruling, text, number, count, notes }) {
  const t = useT();
  // When the note is shown, and where: on a touch screen and on a narrow
  // window it stands in the list (`inPlace`), anywhere else it floats.
  const note = useNote(ruling.id, notes, { beside: besideRuling });
  const { open, pinned, inPlace } = note;

  // The language's own text of the ruling, where it has one.
  const translated = text !== ruling.text;
  const official = t("Translated from the English ruling. The English text is the official one.");
  // Whether the English text is shown under the translation, and the id
  // of the place it is shown in.
  const [original, setOriginal] = useState(false);
  const originalPlace = useId();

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
      {/* The note has no twin of this button under the ruling, so the
          keyboard reaches it in a note that is only looked at as well. */}
      {translated && (
        <div className="ruling-note-translation">
          <p>{official}</p>
          <Correction card={ruling.id} field="ruling" current={text} title={`ruling ${ruling.id}`} />
        </div>
      )}
    </>
  );
  return (
    <li ref={note.item} className="ruling">
      <p>{text}</p>
      <button type="button" className="ruling-note-mark" aria-label={markName(number, count, t)} {...note.mark}>
        <InfoOutlinedIcon fontSize="inherit" aria-hidden="true" />
      </button>
      {/* Always there and empty while the note is shut, so that a screen
          reader says the note once, when it is shown: the box is not the
          button's description as well. */}
      <div id={note.region} role="status" className="ruling-note-region">
        {open && inPlace && (
          <div className="ruling-note ruling-note-in-place" {...note.box}>
            {words}
          </div>
        )}
        {open && !inPlace && (
          <Popper
            open
            anchorEl={note.item.current}
            placement="bottom-end"
            disablePortal
            popperOptions={PLACING}
            modifiers={MODIFIERS}
            role={undefined}
            className="ruling-note ruling-note-floating"
            {...note.box}
          >
            {words}
          </Popper>
        )}
      </div>
      {translated && (
        <div className="ruling-original">
          <button
            type="button"
            className="ruling-original-button"
            aria-expanded={original}
            aria-controls={originalPlace}
            onClick={() => setOriginal((shown) => !shown)}
          >
            {t("English original")}
          </button>
          <div id={originalPlace} className="ruling-original-text">
            {original && (
              <>
                <p lang="en" dir="ltr">
                  {ruling.text}
                </p>
                <p className="ruling-original-line">{official}</p>
              </>
            )}
          </div>
        </div>
      )}
      <p className="rulings-sources">
        <SourceLinks sources={ruling.sources} />
      </p>
    </li>
  );
}
