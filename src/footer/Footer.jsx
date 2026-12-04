// The footer and the short row of links under the search panel. The footer
// says that this is a fan site, not an official Stonemaier Games app, in the
// words of Wingsearch's footer; both link the sister card searches. The list
// of sites is sites.json, the same file in every repo (test/footer.test.mjs
// checks it), so only `site` differs per repo.
import "./Footer.css";
import sites from "./sites.json";
import { openAnalyticsChoice } from "../consent/consent";

function siteById(id) {
  const site = sites.find((s) => s.id === id);
  if (!site) throw new Error(`Unknown site "${id}" in sites.json`);
  return site;
}

// `referrerPolicy`: the sister sites are on this site's origin, so a link to
// one hands it this page's whole address as the referrer. A site that keeps
// its view in the address passes "origin" while the address holds a view.
function SisterLinks({ current, referrerPolicy }) {
  return (
    <ul className="site-links">
      {sites
        .filter((s) => s.id !== current)
        .map((s) => (
          <li key={s.id}>
            <a href={s.url} referrerPolicy={referrerPolicy}>{s.game} cards</a>
          </li>
        ))}
    </ul>
  );
}

// Shown at once, above the cards, so nobody has to scroll to the end of the
// list to find the other sites. It holds no notice: that stands in the footer.
export function SiteNote({ site, referrerPolicy }) {
  return (
    <nav className="site-note" aria-label="Other card searches">
      <span>Other games:</span>{" "}
      <SisterLinks current={site} referrerPolicy={referrerPolicy} />
    </nav>
  );
}

// Shown after the last card, once the whole list is on screen.
export default function Footer({ site: id, rulings = false, referrerPolicy }) {
  const site = siteById(id);
  return (
    <footer className="site-footer">
      <p>
        This site is a fan-made card search for {site.game}. {site.game} and
        its card names, text and art belong to Stonemaier Games; see the{" "}
        <a href={site.gamePage}>{site.game} page on stonemaiergames.com</a>.
      </p>
      {rulings && (
        <p>
          The rulings on the cards are short summaries of Stonemaier Games'
          answers, written for this site. The publisher's own answers are on
          its <a href={site.faq}>{site.game} rules and FAQ page</a>.
        </p>
      )}
      <nav aria-label="Card searches for other Stonemaier games">
        Card searches for other games: <SisterLinks current={id} referrerPolicy={referrerPolicy} />
      </nav>
      {/* Wingsearch's line with this site's game, and where Wingsearch has
          it: a plain line of its own, the last one before the settings. */}
      <p className="site-notice">
        This is not an official Stonemaier Games app and has no official
        connection to {site.game}
      </p>
      <p>
        <a href={site.source}>Source code on GitHub</a>
        {" · "}
        <a href={`${site.source}/issues`}>Report a wrong card</a>
        {" · "}
        <button type="button" className="link-button" onClick={openAnalyticsChoice}>
          Analytics choice
        </button>
      </p>
    </footer>
  );
}
