import React, { useCallback, useReducer, useState, useMemo } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.scss";
import Card from "./card/Card";
import Search, { KINDS, handleSearch } from "./search/Search";
import useViewInAddress from "./search/useViewInAddress";
import { catalogueIn } from "./search/catalogue";
import { useLanguage } from "./i18n/language";
import { keepLanguageFor } from "./i18n/visitor";
import LanguagePicker from "./i18n/LanguagePicker";
import FirstVisit from "./i18n/FirstVisit";
import CardPlace, { useTranslationNotes } from "./i18n/TranslationNote";
import { addressWithoutView, toSearchParams } from "./search/filters.mjs";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";
import Footer, { SiteNote } from "./footer/Footer";
import ConsentBanner from "./consent/ConsentBanner";
import { setPageAddress } from "./consent/consent";
import { countVisit } from "./count/count.mjs";
import SuggestionNote from "./suggest/SuggestionNote";
import { HiddenMatches } from "./kinds/Kinds";

const DISPLAYED_CARDS_INCREMENT = 30;

// Google Analytics is told the page's address without the view: the address
// it was told before the view was kept there.
setPageAddress(() => addressWithoutView(window.location));

// Every visit to the published site is counted without cookies, once for each
// page load: that the list was opened, and nothing of the view or the address
// (src/count/count.mjs).
countVisit("finsearch", "list");

// A visitor's choice of a language is kept under this site's name
// (src/i18n/visitor.js), once the question about analytics has an answer.
keepLanguageFor("finsearch");

// A search of the cards in one language (`catalogue`) for a view.
const search = (state, { catalogue, query }) => handleSearch(catalogue, query);

function App() {
  // The search text, the filters, the sorting and the language, all kept in
  // the address bar.
  const [query, setQuery, viewInAddress, oldNameInAddress, speech] = useViewInAddress();

  // The cards in the language shown: the English ones until another
  // language's file has arrived (src/i18n/language.js).
  const { file } = useLanguage();
  const catalogue = useMemo(() => catalogueIn(file), [file]);

  // Starts with the list of the view the address opens with, so a link to a
  // filtered view never shows the full list first.
  const [cardState, runSearch] = useReducer(search, null, () => handleSearch(catalogue, query));
  // Search runs this for every change of the view, and again when the
  // language changes.
  const triggerSearch = useCallback((view) => runSearch({ catalogue, query: view }), [catalogue]);

  const [displayedCardsCount, setDisplayedCardsCount] = useState(
    DISPLAYED_CARDS_INCREMENT
  );

  const [onlyWithRulings, setOnlyWithRulings] = useState(false);

  // The sister sites share this site's origin, so a link to one would hand
  // it the view in the referrer. While the address holds a view, or is
  // about to, it is told the origin only.
  const linkReferrer =
    viewInAddress || toSearchParams(query, speech.visitor) ? "origin" : undefined;

  const idsWithRulings = useMemo(
    // While the closest names are shown, the closest ones with rulings,
    // chosen apart (see handleSearch).
    () => cardState.guessIdsWithRulings || cardState.filteredCardIds.filter(hasRulings),
    [cardState.guessIdsWithRulings, cardState.filteredCardIds]
  );

  const shownCardIds = onlyWithRulings
    ? idsWithRulings
    : cardState.filteredCardIds;

  // What each deck the count chips keep out of the list would add to it.
  const hiddenIds = onlyWithRulings
    ? cardState.hiddenIdsWithRulings
    : cardState.hiddenIds;

  const displayedCardIds = useMemo(
    () => shownCardIds.slice(0, displayedCardsCount),
    [shownCardIds, displayedCardsCount]
  );

  const hasMore = displayedCardIds.length < shownCardIds.length;

  // The notes about a card's translation: at most one is open at a time.
  const translationNotes = useTranslationNotes();

  function displayMoreCards() {
    setDisplayedCardsCount(displayedCardsCount + DISPLAYED_CARDS_INCREMENT);
  }

  return (
    <div className="App">
      {/* The counts in the search panel count what is on screen, so they
          follow the "Has rulings" switch too. */}
      <Search
        cardState={cardState}
        triggerSearch={triggerSearch}
        shownCardIds={shownCardIds}
        hiddenIds={hiddenIds}
        query={query}
        setQuery={setQuery}
      />
      {/* An old link names the search text `q`, which Google's tag reads
          from the address bar as a search when it starts. The address is
          put right as the page loads; should the browser refuse that, the
          tag is not asked for (and the question not shown) until it is. */}
      {/* What the site did with the browser's language, on a first visit
          to a site that has more than English. */}
      <FirstVisit language={query.language} named={speech.named} onPick={speech.pick} />
      {!oldNameInAddress && <ConsentBanner site="finsearch" measurementId="G-5ZQCX6650Q" />}
      <div className="page-bar page-edge">
        <SiteNote site="finsearch" referrerPolicy={linkReferrer} />
        <RulingsFilter
          checked={onlyWithRulings}
          onChange={setOnlyWithRulings}
          count={idsWithRulings.length}
        />
        <LanguagePicker language={query.language} onPick={speech.pick} />
      </div>
      {cardState.guessFor && shownCardIds.length > 0 && (
        <div className="page-edge">
          <SuggestionNote text={cardState.guessFor} />
        </div>
      )}
      {/* An empty list whose matches are of decks the count chips keep out
          of it says so, and shows them in one click. */}
      <div className="page-edge">
        <HiddenMatches
          kinds={KINDS}
          selection={query.group}
          hiddenIds={shownCardIds.length ? null : hiddenIds}
          guess={cardState.nothingMatches}
          onChange={(group) => setQuery({ ...query, group })}
        />
      </div>
      <InfiniteScroll
        dataLength={displayedCardIds.length}
        next={displayMoreCards}
        hasMore={hasMore}
      >
        <div className="cards-container">
          {/* A card's place holds the card and what hangs on its corners:
              its rulings and, in a language whose texts are not all the
              printed edition's, the note that says so
              (src/i18n/TranslationNote.jsx), which can show the card with
              those texts in English. */}
          {displayedCardIds.map((id) => (
            <CardPlace key={id} className="card-slot" entry={cardState.allCards[id]} notes={translationNotes}>
              {(shown) => (
                <>
                  <Card data={shown} />
                  <RulingsBadge card={cardState.allCards[id]} />
                </>
              )}
            </CardPlace>
          ))}
        </div>
      </InfiniteScroll>
      {/* The footer waits until the whole list is shown; while more cards
          load on scroll it would keep jumping away. SiteNote above the
          cards carries the sister links meanwhile. */}
      {!hasMore && (
        <div className="page-edge">
          <Footer site="finsearch" rulings referrerPolicy={linkReferrer} />
        </div>
      )}
    </div>
  );
}

export default App;
