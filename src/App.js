import React, { useReducer, useState, useMemo, useCallback } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.scss";
import cards from "./assets/cards.json";
import Card from "./card/Card";
import Search, { handleSearch } from "./search/Search";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";
import Footer, { SiteNote } from "./footer/Footer";
import ConsentBanner from "./consent/ConsentBanner";
import SuggestionNote from "./suggest/SuggestionNote";

const DISPLAYED_CARDS_INCREMENT = 30;

function App() {
  const [cardState, dispatchSearch] = useReducer(handleSearch, {
    allCards: cards.reduce(
      (acc, card) => ({ ...acc, [card.id]: card }),
      {}),
    filteredCardIds: cards.map((card) => card.id),
  });

  const [displayedCardsCount, setDisplayedCardsCount] = useState(
    DISPLAYED_CARDS_INCREMENT
  );

  const [onlyWithRulings, setOnlyWithRulings] = useState(false);

  // The search hears of "Has rulings" too, so that the closest names offered
  // for a misspelt name are the closest ones with rulings. A new function when
  // the switch moves, so Search runs the search again.
  const triggerSearch = useCallback(
    (query) => dispatchSearch({ ...query, rulings: onlyWithRulings }),
    [onlyWithRulings]
  );

  const idsWithRulings = useMemo(
    () => cardState.filteredCardIds.filter(hasRulings),
    [cardState.filteredCardIds]
  );

  const shownCardIds = onlyWithRulings
    ? idsWithRulings
    : cardState.filteredCardIds;

  const displayedCardIds = useMemo(
    () => shownCardIds.slice(0, displayedCardsCount),
    [shownCardIds, displayedCardsCount]
  );

  const hasMore = displayedCardIds.length < shownCardIds.length;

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
      />
      <ConsentBanner site="finsearch" measurementId="G-5ZQCX6650Q" />
      <div className="page-bar page-edge">
        <SiteNote site="finsearch" />
        <RulingsFilter
          checked={onlyWithRulings}
          onChange={setOnlyWithRulings}
          count={idsWithRulings.length}
        />
      </div>
      {cardState.guessFor && shownCardIds.length > 0 && (
        <div className="page-edge">
          <SuggestionNote text={cardState.guessFor} />
        </div>
      )}
      <InfiniteScroll
        dataLength={displayedCardIds.length}
        next={displayMoreCards}
        hasMore={hasMore}
      >
        <div className="cards-container">
          {displayedCardIds.map((id) => (
            <div className="card-slot" key={id}>
              <Card data={cardState.allCards[id]} />
              <RulingsBadge card={cardState.allCards[id]} />
            </div>
          ))}
        </div>
      </InfiniteScroll>
      {/* The footer waits until the whole list is shown; while more cards
          load on scroll it would keep jumping away. SiteNote above the
          cards carries the disclaimer and the sister links meanwhile. */}
      {!hasMore && (
        <div className="page-edge">
          <Footer site="finsearch" rulings />
        </div>
      )}
    </div>
  );
}

export default App;
