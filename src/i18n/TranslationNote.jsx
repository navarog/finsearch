// A card's note about its translation (README, "Languages"): one ⓘ on the
// place of a card that, in the language shown, has at least one text
// that is not the printed edition's. Its box names each such text, says
// what it is (a machine's translation, the species' usual name from
// Wikidata, players' own wording) and has a button for each that opens
// the form for a better one; then it says in a sentence that the texts
// named may be wrong (that a machine translated them only where one did:
// a name from Wikidata or players' wording alone is not a machine's), and
// that the others are the printed edition's where the card has such. While
// the box is open the texts it names are tinted
// on the card, and "Show the English text" puts those texts, and no
// others, back into English. A card that is printed throughout has no ⓘ,
// and nothing is drawn inside a card's own frame: the ⓘ stands in a strip
// of room under its card (TranslationNote.css).
//
// It opens, closes and is read like every note of the site (src/note/):
// a look while the pointer rests on the ⓘ or the keyboard is on it, a
// press to keep it open, Escape, a press elsewhere. The box floats beside
// its card on every window (see PLACES): a card has no place for it to
// stand in.
//
// Every text goes through the lookup (src/i18n/i18n.mjs), each sentence
// whole. The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Popper } from "@mui/material";
import { useId, useState } from "react";
import "./TranslationNote.css";
import Correction from "./Correction";
import { useLanguage, useT } from "./language";
import { noteOf, notesIn } from "./provenance.mjs";
import { MODIFIERS, PLACING, useNote } from "../note/useNote";

// Where the box goes: under its card, at the card's right end; above it
// where there is no room below; beside it, on the right or the left,
// where there is room for neither, as under the first row of cards of a
// low window. So it lies over none of its own card's texts wherever the
// window has room for it on one of the four sides.
const PLACES = MODIFIERS.map((modifier) =>
  modifier.name === "flip"
    ? { ...modifier, options: { ...modifier.options, fallbackPlacements: ["top-end", "right-start", "left-start"] } }
    : modifier
);

/** The state of the notes of the list of cards: at most one is shown at a
 * time (src/note/useNote.js). */
export { useNotes as useTranslationNotes } from "../note/useNote";

// What the note calls a text, by its kind. These are words of the game:
// a language's glossary has them.
const labels = (t) => ({
  name: t("Name|what a card is called, in the note about its translation"),
  ability: t("Ability|a card's ability, in the note about its translation"),
  text: t("Card text"),
});

// What a text is, by where the language's file says it came from.
function whatItIs(row, t) {
  if (row.from === "wikidata") return t("the species' usual name in this language, from Wikidata");
  if (row.from === "players") return t("translated by players ({name})", { name: row.credit });
  return t("machine translation");
}

function Noted({ entry, record, notes, className, children }) {
  const t = useT();
  const note = useNote(record.id, notes, { floating: true });
  const { open } = note;
  const ids = useId();
  // Whether the named texts are shown in English: for this card, in this
  // language (another language's catalogue has another record).
  const [asked, setAsked] = useState(null);
  const english = asked === record;
  const names = labels(t);
  return (
    <div ref={note.item} className={`${className || ""} translation-noted${open ? " translation-note-open" : ""}`.trim()}>
      {children(english ? record.inEnglish() : entry)}
      <button type="button" className="translation-note-mark" aria-label={t("About this translation")} {...note.mark}>
        <InfoOutlinedIcon fontSize="inherit" aria-hidden="true" />
      </button>
      {/* Always there and empty while the note is shut, so that a screen
          reader says the note once, when it is shown. */}
      <div id={note.region} role="status" className="translation-note-region">
        {open && (
          <Popper
            open
            anchorEl={note.item.current}
            placement="bottom-end"
            disablePortal
            popperOptions={PLACING}
            modifiers={PLACES}
            role={undefined}
            className="translation-note"
            {...note.box}
          >
            <ul className="translation-note-rows">
              {record.named.map((row) => (
                <li key={row.key} data-text={row.key}>
                  <span className="translation-note-label" id={`${ids}${row.key}`}>
                    {names[row.kind]}
                  </span>{" "}
                  <span className="translation-note-what">{whatItIs(row, t)}</span>
                  <Correction
                    id={`${ids}${row.key}-better`}
                    labelledBy={`${ids}${row.key}`}
                    card={record.id}
                    field={row.key}
                    current={row.current}
                    title={record.title}
                  />
                </li>
              ))}
            </ul>
            <p>
              {record.machine
                ? t("A machine translated the texts named here, not the publisher. They may be wrong. When in doubt, the English text counts.")
                : t("The texts named here are not the publisher's. They may be wrong. When in doubt, the English text counts.")}
            </p>
            {record.printed && <p>{t("The other texts on this card are from the printed edition.")}</p>}
            <button type="button" className="translation-note-english" aria-pressed={english} onClick={() => setAsked(english ? null : record)}>
              {english ? t("Hide the English text") : t("Show the English text")}
            </button>
          </Popper>
        )}
      </div>
    </div>
  );
}

/**
 * The place of one card in the list, with the card's note where it has
 * one.
 * @param entry     the entry as the catalogue has it in the language shown
 * @param notes     what useTranslationNotes gave the list
 * @param className the place's own classes; a site whose cards stand in
 *   the list by themselves gives none, and gets a place only around a card
 *   that has a note (such a site lays its rows out from their tops)
 * @param children  a function that draws what stands in the place, for the
 *   entry it is handed: the entry itself, or the same with the texts the
 *   note names in English
 */
export default function CardPlace({ entry, notes, className, children }) {
  const record = noteOf(entry);
  // In a language whose cards have notes every place has the strip of
  // room the ⓘ stands in, so that the cards of a row stay level.
  const strip = notesIn(useLanguage().file);
  if (record) {
    return (
      <Noted entry={entry} record={record} notes={notes} className={className}>
        {children}
      </Noted>
    );
  }
  if (!className) return children(entry);
  return <div className={strip ? `${className} translation-strip` : className}>{children(entry)}</div>;
}
