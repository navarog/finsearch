// Asks once whether Google Analytics may count the visit: one line and two
// buttons, in a small box. It sits in the page between the search panel and
// the cards, never over them, and the footer's "Analytics choice" link brings
// it back. Same file in all three repos; see consent.js.
//
// The box says nothing else. What Google Analytics counts after "Accept",
// what holds after "Decline", and what the count without cookies takes
// (src/count/count.mjs) are in the README, under "What is counted", one
// press away: the footer links that part beside its line about the count.
// test/consent-words.test.mjs holds the README's sentences and this line.
//
// Where visits are counted without cookies, for every visitor and whatever
// the answer, the line asks about Google Analytics by name: "Decline" then
// declines what the line asks, and not that count. Where nothing is counted
// that way (a local build, a copy on another host, a page without a count
// address) the line is as it was before there was such a count.
//
// The texts go through the lookup (src/i18n/i18n.mjs).
import { useEffect, useRef, useSyncExternalStore } from "react";
import "./Consent.css";
import { choose, getState, init, startIfGranted, subscribe } from "./consent";
import { counting } from "../count/count.mjs";
import { useT } from "../i18n/language";

export default function ConsentBanner({ site, measurementId }) {
  // Before the first render, so a stored answer never flashes the banner.
  init(site, measurementId);
  const { choice, open } = useSyncExternalStore(subscribe, getState);
  const ref = useRef(null);
  const t = useT();
  // Whether visits are counted without cookies as well.
  const counted = counting().visits;

  useEffect(startIfGranted, []);

  // Opened from the footer: take the visitor (and the focus) to the banner.
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  if (choice !== null && !open) return null;
  return (
    <div className="page-edge consent-slot">
      <section className="consent-banner" aria-labelledby="consent-heading" ref={ref} tabIndex={-1}>
        <h2 id="consent-heading">{counted ? t("May Google Analytics count your visit?") : t("May we count your visit?")}</h2>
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
