// The language picker: a button at the far end of the row under the search
// panel, with a globe and the name of the language in use (its code on a
// narrow window), and the panel it opens. It is drawn only where the site
// has a language besides English (src/i18n/visitor.js).
//
// The panel has a search field on top, which takes the keyboard when the
// panel opens and finds a language by its own name, its English name or
// its code. Under it "Your languages": the one in use, the browser's
// languages the site has, and English, always. Then every language by its
// own name, with its English name beside it, so that a name in a script
// the device cannot draw can still be read. No flags: a language is not a
// country. A language that is only partly there says so.
//
// On a wide window the panel hangs under the button, with two columns that
// read across and then down, and scrolls by itself. Where the window has
// too little room under the button it stands above it, and where the
// window's edge is in its way it is moved sideways, so it is inside the
// window wherever the button stands. On a narrow window, and on one too low
// for a panel on either side of the button, it is a sheet that rises from
// the bottom over most of the window.
//
// The arrow keys go through the rows, Escape closes the panel and gives the
// keyboard back to the button, and so does a pick. A row is a button, not a
// link: no link of the page may hold the language (README, "Languages"),
// so the language goes into the address only when a row is pressed, and
// only where the view's rule writes it.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import LanguageIcon from "@mui/icons-material/Language";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./Languages.css";
import { useT } from "./language";
import { ENGLISH_ENTRY, allByName, entryOf, found, yours } from "./languages.mjs";
import { useVisitor } from "./visitor";

// Between the panel and the window's edge, and between it and its button.
const EDGE = 8;
const GAP = 6;
// What a panel under the button needs to show its search field, the
// visitor's own languages and a few rows of all. With less room there, it
// stands on the side of the button that has more.
const LEAST = 320;

/**
 * @param language  the code of the language the view is in
 * @param onPick    called with the code of the language a visitor picked
 */
export default function LanguagePicker({ language, onPick }) {
  const t = useT();
  const visitor = useVisitor();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const button = useRef(null);
  const panel = useRef(null);
  const field = useRef(null);
  const veil = useRef(null);
  const id = useId();

  const close = (giveBack) => {
    setOpen(false);
    setFind("");
    if (giveBack) button.current?.focus();
  };

  // The search field takes the keyboard when the panel opens.
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  // The panel is no higher than the room the window has under the button,
  // so that it scrolls by itself and not with the page. Where that room is
  // too little and there is more above the button, as on a first visit,
  // when the line and the question push the button down, it stands above.
  // Then sideways: it hangs from the button's far edge, and is moved by as
  // much as the window's edge would cut off.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const fit = () => {
      const box = panel.current;
      if (!box) return;
      // The box the panel hangs from: the picker's own, which a row may
      // have made higher than the button.
      const from = (box.offsetParent || button.current).getBoundingClientRect();
      const below = window.innerHeight - from.bottom - GAP - EDGE;
      const above = from.top - GAP - EDGE;
      const up = below < LEAST && above > below;
      box.dataset.side = up ? "above" : "below";
      box.style.setProperty("--language-room", `${Math.floor(up ? above : below)}px`);
      box.style.setProperty("--language-move", "0px");
      const { left, right } = box.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const move = left < EDGE ? EDGE - left : Math.min(0, width - EDGE - right);
      box.style.setProperty("--language-move", `${Math.round(move)}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open]);

  // A press anywhere else closes the panel; the keyboard stays where the
  // press put it. On a narrow window that press lands on the veil over the
  // page, which takes it whole, so that nothing under it is pressed too.
  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event) => {
      if (panel.current?.contains(event.target) || button.current?.contains(event.target)) return;
      if (event.target === veil.current) return;
      setOpen(false);
      setFind("");
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, [open]);

  if (!visitor.known || visitor.list.length === 0) return null;

  const current = entryOf(visitor.list, language) || ENGLISH_ENTRY;
  const searching = find.trim() !== "";
  const mine = searching ? [] : yours(language, visitor.browser, visitor.list);
  const all = found(allByName(visitor.list), find);

  const rows = () => [...panel.current.querySelectorAll(".language-row")];
  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const list = rows();
    const at = list.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" ? Math.min(list.length - 1, at + 1) : at - 1;
    event.preventDefault();
    if (next < 0) field.current.focus();
    else list[next]?.focus();
  };
  // The keyboard left the panel and its button for something else on the page.
  const onBlur = (event) => {
    const to = event.relatedTarget;
    if (!open || !to || panel.current?.contains(to) || button.current.contains(to)) return;
    setOpen(false);
    setFind("");
  };
  const pick = (code) => {
    close(true);
    onPick(code);
  };

  const row = (entry) => (
    <li key={entry.code}>
      <button
        type="button"
        className="language-row"
        data-code={entry.code}
        aria-current={entry.code === language ? "true" : undefined}
        onClick={() => pick(entry.code)}
      >
        <span className="language-own" lang={entry.tag} dir={entry.dir}>
          {entry.name}
        </span>
        {entry.english !== entry.name && (
          <span className="language-english" lang="en" dir="ltr">
            {entry.english}
          </span>
        )}
        {entry.partly && <span className="language-partly">{t("partly translated")}</span>}
        {entry.code === language && <CheckIcon className="language-current" fontSize="inherit" aria-hidden="true" />}
      </button>
    </li>
  );

  return (
    <div className="language-picker">
      <button
        type="button"
        ref={button}
        className="language-button"
        aria-label={t("Language: {name}", { name: current.name })}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
        onBlur={onBlur}
      >
        <LanguageIcon fontSize="inherit" aria-hidden="true" />
        <span className="language-button-name" lang={current.tag} dir={current.dir}>
          {current.name}
        </span>
        <span className="language-button-code">{current.code}</span>
      </button>
      {open && (
        <>
          <div ref={veil} className="language-scrim" onClick={() => close(false)} />
          <div
            ref={panel}
            id={id}
            className="language-panel"
            role="dialog"
            aria-label={t("Language")}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
          >
            <div className="language-find">
              <input
                ref={field}
                type="search"
                value={find}
                onChange={(event) => setFind(event.target.value)}
                placeholder={t("Search languages")}
                aria-label={t("Search languages")}
                autoComplete="off"
                spellCheck="false"
              />
              <button type="button" className="language-close" aria-label={t("Close")} onClick={() => close(true)}>
                <CloseIcon fontSize="inherit" aria-hidden="true" />
              </button>
            </div>
            <div className="language-scroll" tabIndex={-1}>
              {mine.length > 0 && (
                <>
                  <h3 id={`${id}-yours`}>{t("Your languages")}</h3>
                  <ul className="language-rows language-yours" aria-labelledby={`${id}-yours`}>
                    {mine.map(row)}
                  </ul>
                </>
              )}
              <h3 id={`${id}-all`}>
                {t("All languages")} <span className="language-count">{all.length}</span>
              </h3>
              <ul className="language-rows language-all" aria-labelledby={`${id}-all`}>
                {all.map(row)}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
