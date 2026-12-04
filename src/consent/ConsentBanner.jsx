// Asks once whether Google Analytics may count the visit. It sits in the
// page between the search panel and the cards, never over them, and the
// footer's "Analytics choice" link brings it back. The question follows
// wingsearch's banner. Same file in all three repos; see consent.js.
//
// The sentence names what Google's tag sends once it is on the page, which is
// more than this site's code hands to it. With "Enhanced measurement" on in
// the Analytics property (it was for all three sites on 4 Dec 2026) the tag
// also reports changes of the address, a search it finds in the address,
// scrolling and clicks on links to other hosts. Do not promise "nothing
// else" here without reading what the tag sends; test/consent-words.test.mjs
// holds the sentence to it.
//
// The Decline half speaks of what is done after the Decline, because the bar
// is also shown from the footer, after an earlier yes. The tag holds a scroll
// or a click for up to about five seconds before it sends it, and a Decline
// does not stop a hit the tag already holds. Nothing done after the Decline
// is sent.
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
            If you accept, Google Analytics counts visits and page views
            (with each page's address, which can include your search),
            scrolling, and clicks on links that leave the site. After you
            decline, nothing you do is sent to Google Analytics. The site
            works the same either way.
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
