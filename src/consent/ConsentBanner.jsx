// Asks once whether Google Analytics may count the visit. It sits in the
// page between the search panel and the cards, never over them, and the
// footer's "Analytics choice" link brings it back. The wording follows
// wingsearch's banner. Same file in all three repos; see consent.js.
import { useEffect, useRef, useSyncExternalStore } from "react";
import "./Consent.css";
import { choose, getState, init, startIfGranted, subscribe } from "./consent";

export default function ConsentBanner({ site, measurementId }) {
  // Before the first render, so a stored answer never flashes the banner.
  init(site, measurementId);
  const { choice, open } = useSyncExternalStore(subscribe, getState);
  const ref = useRef(null);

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
          <h2 id="consent-heading">May we count your visit?</h2>
          <p>
            If you accept, Google Analytics counts visits and page views on
            this site, with each page's address, which can include your
            search. Nothing else is collected, and the site works the same
            either way.
          </p>
        </div>
        {/* Two identical buttons on purpose: declining has to be exactly as
            easy as accepting. */}
        <div className="consent-actions">
          <button type="button" className="consent-choice" onClick={(e) => choose("granted", e.detail === 0)}>
            Accept
          </button>
          <button type="button" className="consent-choice" onClick={(e) => choose("denied", e.detail === 0)}>
            Decline
          </button>
        </div>
      </section>
    </div>
  );
}
