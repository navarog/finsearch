// The count chips beside the search field, the line under them that says
// what is shown, and the note for an empty list. The rule and the words are
// in kinds.mjs. The same file in wyrmsearch, finsearch and expeditions
// (test/count-chips.test.mjs pins it); each site hands in its own `kinds`:
// `{ key, one, many, tip, says, face, className }`. `says(t)` gives the
// kind's words in the language of the lookup `t` (see kinds.mjs), and
// `face` is what the chip draws after its number: the kind's icon, or a
// word, or a function of the count and `t` that gives one of them.
//
// The chips sit in the header of the search panel, which opens the panel
// when it is clicked, so every click here stops at its button.
import { useState } from "react";
import { Tooltip } from "@mui/material";
import { useT } from "../i18n/language";
import {
  afterClick,
  allShown,
  chipName,
  clickDoes,
  clickSays,
  hiddenMatches,
  isPicked,
  showAll,
  showAlso,
  shownSentence,
} from "./kinds.mjs";
import "./Kinds.css";

// The chips that keep their tooltip shut: a chip that was just pressed, and
// one the keyboard was just moved to, until the pointer and the keyboard
// have left it. A press brings the line with "Show all" up right under the
// chips, and where there is no room above a chip (a narrow window, a page
// scrolled a little) its tooltip opens below it, over that line.
const quiet = new WeakSet();

// A button that goes away when it is used takes the keyboard's place on the
// page with it. After a key press (a click without a pointer has detail 0)
// the place moves to a chip, which says the new state.
const focusChip = (event, kind) => {
  if (event.detail !== 0) return;
  const chips = [...document.querySelectorAll(".kind-chip")];
  const chip = chips.find((one) => one.dataset.kind === kind) || chips[0];
  if (!chip) return;
  quiet.add(chip);
  chip.focus();
};

/**
 * One button per kind: its count and its face. `counts[kind]` is what the
 * list holds of the kind, or would hold if the kind were in it. A kind that
 * is not in the list is drawn grey; `aria-pressed` says a kind was picked.
 * `onChange` gets the new selection.
 */
export function KindChips({ kinds, selection, counts, onChange }) {
  const t = useT();
  // The kind whose tooltip is open.
  const [told, setTold] = useState(null);
  return (
    <div className="search-count-container">
      {kinds.map((kind) => {
        const count = counts[kind.key] || 0;
        const state = !selection[kind.key] ? "out" : isPicked(selection, kind.key) ? "picked" : "";
        return (
          // The chip's place in the row. With a mouse it is the chip and no
          // more; on a touch screen the chip takes a press anywhere in it
          // (Kinds.css, "A finger").
          <span className="kind-chip-place" key={kind.key}>
            {/* Above the chip where there is room, never in the way of a
                click, and shut by a press on its chip (see `quiet`). */}
            <Tooltip
              title={clickSays(clickDoes(selection, kind.key), kind, t)}
              placement="top"
              disableInteractive
              open={told === kind.key}
              onOpen={(event) => {
                if (!quiet.has(event.target.closest(".kind-chip"))) setTold(kind.key);
              }}
              onClose={() => setTold((now) => (now === kind.key ? null : now))}
            >
              <button
                type="button"
                className={["search-count", "kind-chip", kind.className, state].filter(Boolean).join(" ")}
                data-kind={kind.key}
                aria-pressed={state === "picked"}
                aria-label={chipName(kind, count, selection, t)}
                onClick={(event) => {
                  event.stopPropagation();
                  quiet.add(event.currentTarget);
                  setTold(null);
                  onChange(afterClick(selection, kind.key));
                }}
                onMouseLeave={(event) => quiet.delete(event.currentTarget)}
                onBlur={(event) => {
                  // Typing a search takes the keyboard away while the pointer
                  // may still rest on the chip that was clicked.
                  if (!event.currentTarget.matches(":hover")) quiet.delete(event.currentTarget);
                }}
              >
                {count}
                {typeof kind.face === "function" ? kind.face(count, t) : kind.face}
              </button>
            </Tooltip>
          </span>
        );
      })}
    </div>
  );
}

/**
 * Under the chips, while some kind is not in the list: which kinds are
 * shown, and the one click back to all of them. The line itself is always
 * on the page, empty, so that a screen reader hears it fill.
 */
export function ShownKinds({ kinds, selection, onChange }) {
  const t = useT();
  const all = allShown(selection);
  return (
    <div className={`kinds-shown${all ? "" : " on"}`}>
      <span role="status" id="kinds-shown-text">
        {shownSentence(kinds, selection, t)}
      </span>
      {!all && (
        <button
          type="button"
          className="kinds-button"
          aria-describedby="kinds-shown-text"
          onClick={(event) => {
            event.stopPropagation();
            onChange(showAll(selection));
            focusChip(event);
          }}
        >
          {t("Show all")}
        </button>
      )}
    </div>
  );
}

/**
 * Above the cards, when the list is empty and kinds that are not in it hold
 * what was searched for: says so and offers them in one click. `hiddenIds`
 * and `guess` are as kinds.mjs's hiddenMatches takes them; pass `hiddenIds`
 * only while the list is empty.
 */
export function HiddenMatches({ kinds, selection, hiddenIds, guess, onChange }) {
  const t = useT();
  const hidden = hiddenMatches(kinds, hiddenIds, guess, t);
  return (
    <div role="status">
      {hidden && (
        <p className="hidden-matches">
          {hidden.sentence}{" "}
          <button
            type="button"
            className="kinds-button"
            onClick={(event) => {
              onChange(showAlso(selection, hidden.kinds));
              focusChip(event, hidden.kinds[0]);
            }}
          >
            {hidden.button}
          </button>
        </p>
      )}
    </div>
  );
}
