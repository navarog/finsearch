import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ALLOWED_EMOJIS } from "./EmojiTextField";
import { fromSearchParams, holdsOldName, languageNamed, sameButText, withView, withoutView } from "./filters.mjs";
import { ENGLISH, languageOf } from "../i18n/i18n.mjs";
import { showLanguage } from "../i18n/language";
import { MORE, chooseLanguage, dropPick, useVisitor } from "../i18n/visitor";

// The browser's own two methods, taken before any other script can wrap
// them. Google's tag, once a visitor has accepted it, can count a change of
// the address as a page view. The browser sends no event for `pushState`
// and `replaceState`, so a script that wants to hear of them wraps the two
// on `history`. This site has one page, and a change of view is not a visit
// to another one, so the view is written with the methods as the browser
// made them. See "View in the address" in CLAUDE.md.
const { pushState, replaceState } = window.history;

const RETRY_MS = 1000;

// Reads the view from the address bar, for a visitor whose own language is
// `own`. Icon tokens that have no icon are dropped, as the search box does
// when typing, since it draws each token.
const readView = (own) => {
  const query = fromSearchParams(window.location.search, own);
  query.text = query.text.replace(/\[([^\]]+)\]/g, (match, icon) =>
    ALLOWED_EMOJIS.includes(icon) ? match : ""
  );
  return query;
};
const searchNow = () => window.location.search.replace(/^\?/, "");
// The language the address names right now, on a site that has languages
// besides English. It stays in the address until the visitor has a choice
// kept in the browser: it is how a pick that cannot be kept yet holds
// through a reload (src/i18n/visitor.js).
const namedNow = () => (MORE ? languageNamed(window.location.search) : null);
// Whether the address holds a parameter of the view right now.
const holdsView = () => withoutView(window.location.search) !== searchNow();
// Whether it names the search text `q`, as links did at first.
const holdsOld = () => holdsOldName(window.location.search);
// This page's address with `search` for its query string.
const addressWith = (search) => {
  const { pathname, hash } = window.location;
  return `${pathname}${search ? `?${search}` : ""}${hash}`;
};

// The address that was opened is put right as soon as the page loads, before
// anything is drawn: what it holds of the view is written the way this site
// writes it, and parameters that are not the view's stay as they came. So an
// old link with `q` says `find` before Google's tag can be asked for.
// The visitor's own language is not known yet, so the language is left as
// the address has it.
const asOpened = () => withView(window.location.search, readView(), { own: ENGLISH, keep: namedNow() });
if (asOpened() !== searchNow()) {
  try {
    replaceState.call(window.history, null, "", addressWith(asOpened()));
  } catch {
    // Refused; the hook tries again.
  }
}

// The view (search text, filters, sorting) kept in the address bar, so that
// a link shows the same list, a reload keeps it and Back undoes the last
// change. Every change of a filter or the sorting is a step of its own.
// Typing replaces the entry instead of adding one per letter. An address
// that was not written here (the one that was opened, or one Back leads to)
// is only tidied, as above.
//
// The language of a view whose address names none is the visitor's own:
// their choice, else the browser's where the site follows it, else English
// (src/i18n/visitor.js). It is known a moment after the page loads, and
// changes when the visitor chooses; a view that showed the visitor's own
// language then shows the new one. The address names the language where
// it would be read as another without it, and also while it is the
// visitor's pick and cannot be kept in the browser yet, or is what the
// address came with and the visitor has no choice kept.
//
// Returns the view, its setter, whether the address holds a parameter of
// the view (it can lag behind the view while the browser refuses to change
// it), whether the address still names the search text `q`, and what the
// page needs for the language: `named`, the language the address names by
// itself (null when it names none), `pick(code)` for a visitor's choice
// of a language, and `visitor`, whom the address is written for (see
// toSearchParams in filters.mjs).
export default function useViewInAddress() {
  const [query, setQuery] = useState(() => readView());
  const known = useVisitor();
  // What the address named when the view was last read from it, or the
  // visitor's pick since.
  const [named, setNamed] = useState(namedNow);
  const visitor = useMemo(() => ({ own: known.own, keep: known.chosen ? null : named }), [known.own, known.chosen, named]);
  // For the listeners below, which are set once.
  const latest = useRef(null);
  latest.current = { own: known.own, pick: known.pick, named };
  // The view the address holds now; null when the address was not written
  // here (the first run, after Back or Forward, and after the page came
  // back from the browser's back/forward cache).
  const inAddress = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [viewInAddress, setViewInAddress] = useState(holdsView);
  const [oldNameInAddress, setOldNameInAddress] = useState(holdsOld);

  useEffect(() => {
    const search = withView(window.location.search, query, visitor);
    const before = searchNow();
    let retry;
    if (search !== before) {
      // Also the same view, written anew because more is known of the
      // visitor (a choice was kept, say): no step of its own.
      const replace = inAddress.current === null || sameButText(inAddress.current, query);
      try {
        (replace ? replaceState : pushState).call(window.history, null, "", addressWith(search));
      } catch {
        // Safari throws when the address has been changed too often in a
        // short time. An error here would take the whole page down.
      }
      // Chrome does not throw: past its own limit it drops the change
      // without a word. Either way the address did not take the change.
      // The list is right; the address is tried again in a moment.
      if (searchNow() === before) retry = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
    }
    if (!retry) inAddress.current = query;
    setViewInAddress(holdsView());
    setOldNameInAddress(holdsOld());
    return () => clearTimeout(retry);
  }, [query, attempt, visitor]);

  // The language of the view is asked for (src/i18n/language.js). A language
  // the site does not have is taken out of the view, and so out of the
  // address, without a Back step: the view is in the visitor's own again.
  useEffect(() => {
    showLanguage(query.language, () => {
      inAddress.current = null;
      setNamed(null);
      setQuery((view) => {
        const own = languageOf(null, !!view.text, latest.current.own);
        return { ...view, language: own === view.language ? ENGLISH : own };
      });
    });
  }, [query.language]);

  // The visitor's own language has become known, or has changed: a view
  // that showed the visitor's own language shows the new one. A view whose
  // language the address names keeps it, and so does one with a search
  // text, which is read as English.
  const ownBefore = useRef(ENGLISH);
  useEffect(() => {
    if (!known.known) return;
    const before = ownBefore.current;
    ownBefore.current = known.own;
    if (before === known.own || latest.current.named) return;
    inAddress.current = null;
    setQuery((view) => (view.text || view.language !== before ? view : { ...view, language: known.own }));
  }, [known.known, known.own]);

  // A visitor's choice of a language, in the picker or on the line of a
  // first visit. It is kept where it can be (src/i18n/visitor.js); until
  // then the address names it.
  const pick = useCallback((code) => {
    chooseLanguage(code);
    setNamed(code);
    setQuery((view) => (view.language === code ? view : { ...view, language: code }));
  }, []);

  useEffect(() => {
    // Back or Forward. The event stops here: nothing else on the page needs
    // it, and a tag that counts changes of the address as page views would
    // count the step (see the top of this file). This listener is added
    // before the tag can be on the page, so it runs first.
    const onPopState = (event) => {
      event.stopImmediatePropagation();
      inAddress.current = null;
      // A pick that is held for the answer about analytics goes with the
      // view that showed it.
      if (namedNow() !== latest.current.pick) dropPick();
      setNamed(namedNow());
      setQuery(readView(latest.current.own));
    };
    // The browser shows the page again as it left it (a visitor followed a
    // link away and pressed Back). Google's tag hears of that too, and can
    // report a page view of the address bar as it is at that moment,
    // whatever address it was given. So while the event is passed round,
    // the address is without the view; the effect above puts the view back
    // right after. The tag needs the event for other things (it counts the
    // time on the page again), so it is stopped only if the browser
    // refuses to change the address.
    const onPageShow = (event) => {
      if (!event.persisted || !holdsView()) return;
      try {
        replaceState.call(window.history, null, "", addressWith(withoutView(window.location.search)));
      } catch {
        // Refused, as above.
      }
      if (holdsView()) {
        event.stopImmediatePropagation();
        return;
      }
      inAddress.current = null;
      setTimeout(() => setAttempt((n) => n + 1));
    };
    window.addEventListener("popstate", onPopState, true);
    window.addEventListener("pageshow", onPageShow, true);
    return () => {
      window.removeEventListener("popstate", onPopState, true);
      window.removeEventListener("pageshow", onPageShow, true);
    };
  }, []);

  return [query, setQuery, viewInAddress, oldNameInAddress, { named, pick, visitor }];
}
