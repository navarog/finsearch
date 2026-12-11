// The footer and the short row of links under the search panel. The footer
// says that this is a fan site, not an official Stonemaier Games app, in the
// words of Wingsearch's footer; both link the sister card searches. The list
// of sites is sites.json, the same file in every repo (test/footer.test.mjs
// checks it), so only `site` differs per repo.
//
// Every text goes through the lookup (src/i18n/i18n.mjs), with the game's
// name put in: a game is called the same in every language here. In a
// language that has machine translation the footer says so (README,
// "Languages").
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import "./Footer.css";
import sites from "./sites.json";
import { openAnalyticsChoice } from "../consent/consent";
import { countLine } from "../count/count.mjs";
import Correction from "../i18n/Correction";
import { useLanguage, useT } from "../i18n/language";
import { machineIn } from "../i18n/provenance.mjs";
import { MORE } from "../i18n/visitor";

function siteById(id) {
  const site = sites.find((s) => s.id === id);
  if (!site) throw new Error(`Unknown site "${id}" in sites.json`);
  return site;
}

// `referrerPolicy`: the sister sites are on this site's origin, so a link to
// one hands it this page's whole address as the referrer. A site that keeps
// its view in the address passes "origin" while the address holds a view.
function SisterLinks({ current, referrerPolicy }) {
  const t = useT();
  return (
    <ul className="site-links">
      {sites
        .filter((s) => s.id !== current)
        .map((s) => (
          <li key={s.id}>
            <a href={s.url} referrerPolicy={referrerPolicy}>{t.rich("{game} cards", { game: s.game })}</a>
          </li>
        ))}
    </ul>
  );
}

// Shown at once, above the cards, so nobody has to scroll to the end of the
// list to find the other sites. It holds no notice: that stands in the footer.
export function SiteNote({ site, referrerPolicy }) {
  const t = useT();
  return (
    <nav className="site-note" aria-label={t("Other card searches")}>
      <span>{t("Other games:")}</span>{" "}
      <SisterLinks current={site} referrerPolicy={referrerPolicy} />
    </nav>
  );
}

// Shown after the last card, once the whole list is on screen.
export default function Footer({ site: id, rulings = false, referrerPolicy }) {
  const site = siteById(id);
  const t = useT();
  const game = site.game;
  // That visits are counted without cookies, where they are: one short line,
  // with a link to the README's part that says what is counted. The question
  // itself says nothing of that count.
  const counted = countLine(t);
  // Whether the language shown has a text a machine translated: the
  // footer then says how to tell such a text, in every other language
  // nothing (src/i18n/provenance.mjs).
  const machine = machineIn(useLanguage().file);
  const link = (href) => (parts, key) => <a key={key} href={href}>{parts}</a>;
  return (
    <footer className="site-footer">
      <p>
        {t.rich(
          "This site is a fan-made card search for {game}. {game} and its card names, text and art belong to Stonemaier Games; see the <page>{game} page on stonemaiergames.com</page>.",
          { game, page: link(site.gamePage) }
        )}
      </p>
      {rulings && (
        <p>
          {t.rich(
            "The rulings on the cards are short summaries of Stonemaier Games' answers, written for this site. The publisher's own answers are on its <faq>{game} rules and FAQ page</faq>.",
            { game, faq: link(site.faq) }
          )}
        </p>
      )}
      {/* The ⓘ is drawn as the icon the cards carry, not typed. The button
          opens the form for a better translation with the language alone:
          a text of the printed edition has no button of its own on its
          card. */}
      {machine && (
        <p className="site-translation">
          {t.rich(
            "Card names and texts come from the printed edition where one exists. Everything else is machine translation, marked <mark></mark> on the card.",
            { mark: (parts, key) => <InfoOutlinedIcon key={key} className="site-translation-mark" fontSize="inherit" titleAccess={t("About this translation")} /> }
          )}{" "}
          <Correction className="link-button" />
        </p>
      )}
      <nav aria-label={t("Card searches for other Stonemaier games")}>
        {t("Card searches for other games:")} <SisterLinks current={id} referrerPolicy={referrerPolicy} />
      </nav>
      {/* Wingsearch's line with this site's game, and where Wingsearch has
          it: a plain line of its own, the last one before the settings and
          what is said about counting and about keeping. */}
      <p className="site-notice">
        {t("This is not an official Stonemaier Games app and has no official connection to {game}", { game })}
      </p>
      {counted && (
        <p className="site-count">
          {counted} <a href={`${site.source}#what-is-counted`}>{t("What is counted")}</a>
        </p>
      )}
      {/* What the site keeps for a language, said where it keeps one: on a
          site that has languages besides English. The choice is one name in
          this browser's storage for the site, and nothing else is written
          for a language (src/i18n/visitor.js; README, "Languages"). */}
      {MORE && (
        <p>
          {t("A language you choose is kept nowhere but in this browser, and the site sends it to no one else. Clearing this site's data in the browser removes what was kept.")}
        </p>
      )}
      <p>
        <a href={site.source}>{t("Source code on GitHub")}</a>
        {" · "}
        <a href={`${site.source}/issues`}>{t("Report a wrong card")}</a>
        {" · "}
        <button type="button" className="link-button" onClick={openAnalyticsChoice}>
          {t("Analytics choice")}
        </button>
      </p>
    </footer>
  );
}
