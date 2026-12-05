import { useEffect, useRef, useState } from "react";
import { ALLOWED_EMOJIS } from "./EmojiTextField";
import { fromSearchParams, holdsOldName, sameButText, withView, withoutView } from "./filters.mjs";
import { languageOf } from "../i18n/i18n.mjs";
import { showLanguage } from "../i18n/language";

// The browser's own two methods, taken before any other script can wrap
// them. Google's tag, once a visitor has accepted it, can count a change of
// the address as a page view. The browser sends no event for `pushState`
// and `replaceState`, so a script that wants to hear of them wraps the two
// on `history`. This site has one page, and a change of view is not a visit
// to another one, so the view is written with the methods as the browser
// made them. See "View in the address" in CLAUDE.md.
const { pushState, replaceState } = window.history;

const RETRY_MS = 1000;

// Reads the view from the address bar. Icon tokens that have no icon are
// dropped, as the search box does when typing, since it draws each token.
const readView = () => {
  const query = fromSearchParams(window.location.search);
  query.text = query.text.replace(/\[([^\]]+)\]/g, (match, icon) =>
    ALLOWED_EMOJIS.includes(icon) ? match : ""
  );
  return query;
};
const searchNow = () => window.location.search.replace(/^\?/, "");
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
if (withView(window.location.search, readView()) !== searchNow()) {
  try {
    replaceState.call(window.history, null, "", addressWith(withView(window.location.search, readView())));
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
// Returns the view, its setter, whether the address holds a parameter of
// the view (it can lag behind the view while the browser refuses to change
// it), and whether the address still names the search text `q`.
export default function useViewInAddress() {
  const [query, setQuery] = useState(readView);
  // The view the address holds now; null when the address was not written
  // here (the first run, after Back or Forward, and after the page came
  // back from the browser's back/forward cache).
  const inAddress = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [viewInAddress, setViewInAddress] = useState(holdsView);
  const [oldNameInAddress, setOldNameInAddress] = useState(holdsOld);

  useEffect(() => {
    const search = withView(window.location.search, query);
    const before = searchNow();
    let retry;
    if (search !== before) {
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
  }, [query, attempt]);

  // The language of the view is asked for (src/i18n/language.js). A language
  // the site does not have is taken out of the view, and so out of the
  // address, without a Back step.
  useEffect(() => {
    showLanguage(query.language, () => {
      inAddress.current = null;
      setQuery((view) => ({ ...view, language: languageOf(null, !!view.text) }));
    });
  }, [query.language]);

  useEffect(() => {
    // Back or Forward. The event stops here: nothing else on the page needs
    // it, and a tag that counts changes of the address as page views would
    // count the step (see the top of this file). This listener is added
    // before the tag can be on the page, so it runs first.
    const onPopState = (event) => {
      event.stopImmediatePropagation();
      inAddress.current = null;
      setQuery(readView());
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

  return [query, setQuery, viewInAddress, oldNameInAddress];
}
