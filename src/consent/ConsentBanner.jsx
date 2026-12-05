// Asks once whether Google Analytics may count the visit. It sits in the
// page between the search panel and the cards, never over them, and the
// footer's "Analytics choice" link brings it back. The question follows
// wingsearch's banner. Same file in all three repos; see consent.js.
//
// Where visits are counted without cookies (src/count/count.mjs), for every
// visitor and whatever the answer, the question says so first, in one line,
// and its heading asks about Google Analytics by name: "Decline" then
// declines what the heading asks. Where nothing is counted that way (a local
// build, a copy on another host, a page without a count address) the heading
// and the text are as they were before there was such a count.
//
// The sentence names what Google's tag was measured to send after Accept,
// which is not what this site's code hands to it. Measured with the tag as
// Google served it on 4 Dec 2026 at 09:34 UTC, with "Enhanced measurement"
// switched off in the Analytics property: a page view on each page load and,
// when the page is left, the time spent on it, each with the address without
// the search and the filters (see setPageAddress in consent.js). If a module
// of Enhanced measurement is switched on again the tag sends more, and the
// sentence has to be measured and written again. Do not promise "nothing
// else" here; test/consent-words.test.mjs holds the sentence.
//
// The Decline half speaks of what is done after the Decline, because the bar
// is also shown from the footer, after an earlier yes. The tag holds the page
// view of a page loaded later in a visit for about five seconds before it
// sends it, and a Decline does not stop a hit the tag already holds. Nothing
// done after the Decline is sent.
//
// The texts go through the lookup (src/i18n/i18n.mjs). A translation of the
// sentence has to say the same and promise no more.
import { useEffect, useRef, useSyncExternalStore } from "react";
import "./Consent.css";
import { choose, getState, init, startIfGranted, subscribe } from "./consent";
import { countLine } from "../count/count.mjs";
import { useT } from "../i18n/language";

export default function ConsentBanner({ site, measurementId }) {
  // Before the first render, so a stored answer never flashes the banner.
  init(site, measurementId);
  const { choice, open } = useSyncExternalStore(subscribe, getState);
  const ref = useRef(null);
  const t = useT();
  // What the count without cookies holds, where there is one.
  const counted = countLine(t);

  useEffect(startIfGranted, []);

  // Opened from the footer: take the visitor (and the focus) to the banner.
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  if (choice !== null && !open) return null;
  return (
    <div className="page-edge consent-slot">
      <section className="consent-banner" aria-labelledby="consent-heading" ref={ref} tabIndex={-1}>
        <div className="consent-text">
          <h2 id="consent-heading">{counted ? t("May Google Analytics count your visit too?") : t("May we count your visit?")}</h2>
          {counted && <p>{counted}</p>}
          <p>
            {t("If you accept, Google Analytics counts visits and page views, with each page's address and the time you spend on it. After you decline, nothing you do is sent to Google Analytics. The site works the same either way.")}
          </p>
        </div>
        {/* Two identical buttons on purpose: declining has to be exactly as
            easy as accepting. */}
        <div className="consent-actions">
          <button type="button" className="consent-choice" onClick={(e) => choose("granted", e.detail === 0)}>
            {t("Accept")}
          </button>
          <button type="button" className="consent-choice" onClick={(e) => choose("denied", e.detail === 0)}>
            {t("Decline")}
          </button>
        </div>
      </section>
    </div>
  );
}
