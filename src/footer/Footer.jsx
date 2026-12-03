// The footer and the short note under the search panel. Both say that this
// is a fan site, not an official Stonemaier product, and link the sister
// card searches. The list of sites is sites.json, the same file in every
// repo (test/footer.test.mjs checks it), so only `site` differs per repo.
import "./Footer.css";
import sites from "./sites.json";
import { openAnalyticsChoice } from "../consent/consent";

function siteById(id) {
  const site = sites.find((s) => s.id === id);
  if (!site) throw new Error(`Unknown site "${id}" in sites.json`);
  return site;
}

function SisterLinks({ current }) {
  return (
    <ul className="site-links">
      {sites
        .filter((s) => s.id !== current)
        .map((s) => (
          <li key={s.id}>
            <a href={s.url}>{s.game} cards</a>
          </li>
        ))}
    </ul>
  );
}

// Shown at once, above the cards, so nobody has to scroll to the end of the
// list to find the disclaimer or the other sites.
export function SiteNote({ site }) {
  return (
    <aside className="site-note" aria-label="About this site">
      <span>This is not an official Stonemaier product.</span>{" "}
      <span className="site-note-more">
        More: <SisterLinks current={site} />
      </span>
    </aside>
  );
}

// Shown after the last card, once the whole list is on screen.
export default function Footer({ site: id, rulings = false }) {
  const site = siteById(id);
  return (
    <footer className="site-footer">
      <p>
        <strong>This is not an official Stonemaier product.</strong> This site
        is a fan-made card search for {site.game}. {site.game} and its card
        names, text and art belong to Stonemaier Games; see the{" "}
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
        Card searches for other games: <SisterLinks current={id} />
      </nav>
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
