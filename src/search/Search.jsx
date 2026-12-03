import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SortIcon from "@mui/icons-material/Sort";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  ThemeProvider,
  Tooltip,
  createTheme,
} from "@mui/material";
import { useEffect, useState, useMemo, useRef } from "react";
import EmojiTextField, { ALLOWED_EMOJIS } from "./EmojiTextField";
import EmojiButton from "./EmojiButton";
import {
  FILTERS,
  countValues,
  defaultQuery,
  fromSearchParams,
  isDefault,
  matches,
  sortIds,
  toSearchParams,
} from "./filters.mjs";
import { textSearch } from "./textSearch.mjs";
import "./Search.scss";
import cards from "../assets/cards.json";
import { hasRulings } from "../rulings/rulings";
import { nameSuggester, suggestIds } from "../suggest/suggest.mjs";

import FishFromHand from "../assets/icons/FishFromHand.svg";
import StarterIcon from "../assets/icons/StarterIcon.svg";
import LengthSmall from "../assets/icons/FishLengthSmall.svg";
import LengthMedium from "../assets/icons/FishLengthMedium.svg";
import LengthLarge from "../assets/icons/FishLengthLarge.svg";
import Sunlight from "../assets/icons/Sun.svg";
import Twilight from "../assets/icons/Dusk.svg";
import Midnight from "../assets/icons/Night.svg";
import Bioluminescent from "../assets/icons/Bioluminescent.svg";
import Camouflage from "../assets/icons/Camouflage.svg";
import Electric from "../assets/icons/Electric.svg";
import Predator from "../assets/icons/Predator.svg";
import Venomous from "../assets/icons/Venomous.svg";
import DrawCard from "../assets/icons/DrawCard.svg";
import FishEgg from "../assets/icons/FishEgg.svg";
import YoungFish from "../assets/icons/YoungFish.svg";
import SchoolFish from "../assets/icons/SchoolFish.svg";
import ConsumeFish from "../assets/icons/ConsumeFish.svg";

// Some icons (the corals, NoCost) carry Inkscape tags that the SVG-to-component
// step of a static import cannot read, so they are loaded the way Card.jsx and
// EmojiButton.jsx load icons.
const icon = (name) => require(`../assets/icons/${name}.svg`);
const AnyCoral = icon("AnyCoral");
const GreenCoral = icon("GreenCoral");
const PurpleCoral = icon("PurpleCoral");
const BlueCoral = icon("BlueCoral");
const NoCost = icon("NoCost");

// Filled straight away (not after an import), so that a shared link with a
// search text finds its cards on the first render.
const searchText = textSearch(cards);

// Built on the first search that finds nothing; see src/suggest/suggest.mjs.
const names = nameSuggester(cards);

export function handleSearch(state, query) {
  const searchedIds = query.text
    ? searchText(query.text)
    : Object.values(state.allCards).map((card) => card.id);
  const passesFilters = (id) => matches(query, state.allCards[id]);

  // A text that matched nothing at all, before any filter, is most often a
  // misspelt name: show the closest names that pass the same filters, in
  // order of closeness. A text that matched anything keeps its own result,
  // even when the filters leave nothing of it.
  //
  // The six closest with rulings are chosen apart from the six closest, so
  // that "Has rulings" counts and shows the closest ones it has, not the few of
  // the six that happen to have rulings. App uses `guessIdsWithRulings` instead
  // of filtering `filteredCardIds`.
  if (query.text && !searchedIds.length) {
    const all = suggestIds(names, query.text, passesFilters);
    const withRulings = suggestIds(names, query.text, (id) => passesFilters(id) && hasRulings(id));
    return {
      ...state,
      filteredCardIds: all.ids,
      guessIdsWithRulings: withRulings.ids,
      guessFor: all.guess || withRulings.guess ? query.text : null,
    };
  }

  const filteredIds = searchedIds.filter(passesFilters);

  return {
    ...state,
    filteredCardIds: sortIds(filteredIds, state.allCards, query.sortBy, query.sortOrder),
    guessIdsWithRulings: null,
    guessFor: null,
  };
}

// The labels and icons of the panel sections. The values and how they match
// are in filters.mjs; "group" is shown as the counts in the header.
const SECTIONS = {
  expansion: {
    label: "Expansion",
    values: { base: { label: "Base game" }, sr: { label: "Sharks & Reefs" } },
  },
  zones: {
    label: "Zone",
    hint: "lives in any of",
    values: {
      sunlight: { label: "Sunlight", icon: Sunlight },
      twilight: { label: "Twilight", icon: Twilight },
      midnight: { label: "Midnight", icon: Midnight },
    },
  },
  length: {
    label: "Length",
    values: {
      small: { label: "Small", icon: LengthSmall, title: "Under 50 cm" },
      medium: { label: "Medium", icon: LengthMedium, title: "50 to 149 cm" },
      large: { label: "Large", icon: LengthLarge, title: "150 cm or more" },
    },
  },
  abilityType: {
    label: "Ability",
    values: {
      WhenPlayed: { label: "When played" },
      IfActivated: { label: "If activated" },
      GameEnd: { label: "Game end" },
    },
  },
  cost: {
    label: "Cost",
    hint: "paid only with",
    values: {
      cards: { label: "Cards", icon: DrawCard, title: "Discard fish cards from your hand" },
      eggs: { label: "Eggs", icon: FishEgg },
      young: { label: "Young", icon: YoungFish, title: "Young fish" },
      school: { label: "School fish", icon: SchoolFish },
      consume: { label: "Consume", icon: ConsumeFish, title: "Played on top of a shorter fish" },
      free: { label: "Free", icon: NoCost, title: "No cost" },
    },
  },
  points: {
    label: "Points",
    values: {
      "1-2": { label: "1–2" },
      "3-4": { label: "3–4" },
      "5-6": { label: "5–6" },
      "7+": { label: "7+" },
    },
  },
  coral: {
    label: "Coral",
    hint: "needed in the dive site",
    values: {
      none: { label: "None" },
      any: { label: "Any", icon: AnyCoral, title: "Coral of any colour" },
      green: { label: "Green", icon: GreenCoral },
      purple: { label: "Purple", icon: PurpleCoral },
      blue: { label: "Blue", icon: BlueCoral },
    },
  },
  tags: {
    label: "Tags",
    hint: "has all of",
    values: {
      Bioluminescent: { label: "Bioluminescent", icon: Bioluminescent },
      Camouflage: { label: "Camouflage", icon: Camouflage },
      Electric: { label: "Electric", icon: Electric },
      Predator: { label: "Predator", icon: Predator },
      Venomous: { label: "Venomous", icon: Venomous },
    },
  },
};

const SORT_LABELS = {
  number: "Number",
  name: "Name",
  points: "Points",
  cost: "Cost",
  length: "Length",
};

// Reads the view from the address bar. Icon tokens that have no icon are
// dropped, as the search box does when typing, since it draws each token.
const readQuery = () => {
  const query = fromSearchParams(window.location.search);
  query.text = query.text.replace(/\[([^\]]+)\]/g, (match, icon) =>
    ALLOWED_EMOJIS.includes(icon) ? match : ""
  );
  return query;
};

const withoutText = (query) => toSearchParams({ ...query, text: "" });

function FilterSection({ filter, query, setQuery, counts }) {
  const section = SECTIONS[filter.key];
  const selection = query[filter.key];
  const setAll = (on) =>
    setQuery({
      ...query,
      [filter.key]: Object.fromEntries(filter.values.map((value) => [value, on])),
    });
  const allOn = filter.values.every((value) => selection[value]);
  const allOff = filter.values.every((value) => !selection[value]);

  return (
    <div className="filter-section" role="group" aria-labelledby={`filter-${filter.key}`}>
      <div className="filter-header">
        <span className="filter-label" id={`filter-${filter.key}`}>
          {section.label}
          {section.hint && <span className="filter-hint"> {section.hint}</span>}
        </span>
        <div className="filter-header-buttons">
          {filter.mode !== "all" && (
            <button type="button" className="filter-select-all" disabled={allOn} onClick={() => setAll(true)}>
              All
            </button>
          )}
          <button type="button" className="filter-clear-all" disabled={allOff} onClick={() => setAll(false)}>
            Clear
          </button>
        </div>
      </div>
      <div className="row">
        {filter.values.map((value) => {
          const chip = section.values[value];
          const on = !!selection[value];
          return (
            <button
              type="button"
              key={value}
              className={`type-filter ${on ? "active" : ""}`}
              aria-pressed={on}
              title={chip.title}
              onClick={() =>
                setQuery({ ...query, [filter.key]: { ...selection, [value]: !on } })
              }
            >
              {chip.icon && <img src={chip.icon} alt="" />}
              {chip.label} ({counts[filter.key][value]})
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Search({ cardState, triggerSearch, shownCardIds }) {
  const [query, setQuery] = useState(readQuery);
  const previousQuery = useRef(null);

  useEffect(() => {
    triggerSearch(query);
  }, [query, triggerSearch]);

  // Keep the address bar in step with the view, so that it can be shared and
  // Back undoes a filter. Typing replaces the entry instead of adding one per
  // letter; the first run only tidies the address that was opened.
  useEffect(() => {
    const previous = previousQuery.current;
    previousQuery.current = query;
    const search = toSearchParams(query);
    if (search === window.location.search.replace(/^\?/, "")) return;
    const url = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
    if (previous === null || withoutText(previous) === withoutText(query))
      window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }, [query]);

  useEffect(() => {
    const onPopState = () => setQuery(readQuery());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Count what is on screen: App may hide more cards after the search (the
  // "Has rulings" switch), and the counts must agree with the list.
  const countedIds = shownCardIds || cardState.filteredCardIds;
  const counts = useMemo(
    () => countValues(countedIds.map((id) => cardState.allCards[id])),
    [countedIds, cardState.allCards]
  );

  const filtersChanged =
    FILTERS.some((filter) => !isDefault(filter, query[filter.key])) ||
    query.sortBy !== "number" ||
    query.sortOrder !== "asc";

  const toggleGroup = (group) => (e) => {
    setQuery({ ...query, group: { ...query.group, [group]: !query.group[group] } });
    e.stopPropagation();
  };

  const theme = createTheme({
    typography: {
      fontFamily: "Barlow Condensed, sans-serif",
      fontSize: 15,
    },
  });

  return (
    <ThemeProvider theme={theme}>
      <div className="search-container">
        <Accordion>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="panel1-content"
            id="panel1-header"
          >
            <div className="search-summary">
                <EmojiTextField
                  query={query}
                  setQuery={setQuery}
                  label="Search the cards"
                  placeholder="Search the cards by their names"
                  onClick={(e) => e.stopPropagation()}
                />
              <div className="search-count-container">
                <Tooltip title="Main cards">
                  <div
                    className={`search-count ${query.group.main ? "" : "disabled"}`}
                    onClick={toggleGroup("main")}
                  >
                    {counts.group.main}
                    <img src={FishFromHand} alt="Cards" />
                  </div>
                </Tooltip>
                <Tooltip title="Starter cards">
                  <div
                    className={`search-count ${query.group.starter ? "" : "disabled"}`}
                    onClick={toggleGroup("starter")}
                  >
                    {counts.group.starter}
                    <img src={StarterIcon} alt="Starters" />
                  </div>
                </Tooltip>
                <Tooltip title="Forage fish printed on the ocean mat">
                  <div
                    className={`search-count forage-count ${query.group.forage ? "" : "disabled"}`}
                    onClick={toggleGroup("forage")}
                  >
                    {counts.group.forage}
                    <span className="forage-label">mat</span>
                  </div>
                </Tooltip>
              </div>
            </div>
          </AccordionSummary>
          <AccordionDetails>
            Filter by the abilities
            <Tooltip title="Search by the icons in the ability powers">
              <div className="emoji-row">
                {ALLOWED_EMOJIS.map((emoji, index) => (
                  <EmojiButton key={index} query={query} setQuery={setQuery} icon={emoji} />
                ))}
              </div>
            </Tooltip>
            <div className="search-details">
              {FILTERS.filter((filter) => SECTIONS[filter.key]).map((filter) => (
                <FilterSection
                  key={filter.key}
                  filter={filter}
                  query={query}
                  setQuery={setQuery}
                  counts={counts}
                />
              ))}
              <div className="filter-section" role="group" aria-labelledby="sort-label">
                <div className="filter-header">
                  <span className="filter-label" id="sort-label">Sort by</span>
                  <div className="filter-header-buttons">
                    <button
                      type="button"
                      className={`sort-order-toggle ${query.sortOrder === "desc" ? "active" : ""}`}
                      onClick={() =>
                        setQuery({ ...query, sortOrder: query.sortOrder === "asc" ? "desc" : "asc" })
                      }
                      aria-label={`Sort order: ${query.sortOrder === "asc" ? "ascending" : "descending"}`}
                    >
                      <SortIcon sx={{ fontSize: 20 }} />
                      {query.sortOrder === "asc" ? "Ascending" : "Descending"}
                    </button>
                  </div>
                </div>
                <div className="row">
                  {Object.entries(SORT_LABELS).map(([sortBy, label]) => (
                    <button
                      type="button"
                      key={sortBy}
                      className={`type-filter ${query.sortBy === sortBy ? "active" : ""}`}
                      aria-pressed={query.sortBy === sortBy}
                      onClick={() => setQuery({ ...query, sortBy })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {filtersChanged && (
              <div className="filter-reset-row">
                <button
                  type="button"
                  className="filter-reset"
                  onClick={() => setQuery({ ...defaultQuery(), text: query.text })}
                >
                  Reset filters and sorting
                </button>
              </div>
            )}
          </AccordionDetails>
        </Accordion>
      </div>
    </ThemeProvider>
  );
}

export default Search;
