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
import { useEffect, useMemo } from "react";
import EmojiTextField, { ALLOWED_EMOJIS } from "./EmojiTextField";
import EmojiButton from "./EmojiButton";
import {
  FILTERS,
  countValues,
  defaultQuery,
  isDefault,
  matches,
  sortIds,
} from "./filters.mjs";
import { textSearch } from "./textSearch.mjs";
import "./Search.scss";
import cards from "../assets/cards.json";
import { hasRulings } from "../rulings/rulings";
import { nameSuggester, suggestIds } from "../suggest/suggest.mjs";
import { KindChips, ShownKinds } from "../kinds/Kinds";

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

// The count chips of the header, in the order they are drawn: one per value
// of the "group" filter in filters.mjs. See src/kinds/.
export const KINDS = [
  { key: "main", one: "main card", many: "main cards", face: <img src={FishFromHand} alt="Cards" /> },
  {
    key: "starter",
    one: "starter card",
    many: "starter cards",
    face: <img src={StarterIcon} alt="Starters" />,
  },
  {
    key: "forage",
    one: "forage fish",
    many: "forage fish",
    tip: "forage fish printed on the ocean mat",
    className: "forage-count",
    face: <span className="forage-label">mat</span>,
  },
];

export function handleSearch(state, query) {
  const searchedIds = query.text
    ? searchText(query.text)
    : Object.values(state.allCards).map((card) => card.id);
  // A text that matched nothing at all, before any filter, is most often a
  // misspelt name: show the closest names that pass the same filters, in
  // order of closeness. A text that matched anything keeps its own result,
  // even when the filters leave nothing of it.
  const nothingMatches = !!query.text && !searchedIds.length;

  // The list with the decks of `group` in it.
  const listFor = (group) => {
    const view = { ...query, group };
    const passesFilters = (id) => matches(view, state.allCards[id]);

    // The six closest with rulings are chosen apart from the six closest, so
    // that "Has rulings" counts and shows the closest ones it has, not the few of
    // the six that happen to have rulings. App uses `guessIdsWithRulings` instead
    // of filtering `filteredCardIds`.
    if (nothingMatches) {
      const all = suggestIds(names, query.text, passesFilters);
      const withRulings = suggestIds(names, query.text, (id) => passesFilters(id) && hasRulings(id));
      return {
        filteredCardIds: all.ids,
        guessIdsWithRulings: withRulings.ids,
        guessFor: all.guess || withRulings.guess ? query.text : null,
      };
    }

    const filteredIds = searchedIds.filter(passesFilters);

    return {
      filteredCardIds: sortIds(filteredIds, state.allCards, query.sortBy, query.sortOrder),
      guessIdsWithRulings: null,
      guessFor: null,
    };
  };

  // What each deck that is not in the list would add to it, and what it
  // would add with "Has rulings" on. Its count chip shows that number, and
  // the page offers these when the list is empty (src/kinds/).
  const hiddenIds = {};
  const hiddenIdsWithRulings = {};
  for (const kind of Object.keys(query.group).filter((kind) => !query.group[kind])) {
    const withKind = listFor({ ...query.group, [kind]: true });
    const ofKind = (id) => state.allCards[id].group === kind;
    hiddenIds[kind] = withKind.filteredCardIds.filter(ofKind);
    hiddenIdsWithRulings[kind] = (
      withKind.guessIdsWithRulings || withKind.filteredCardIds.filter(hasRulings)
    ).filter(ofKind);
  }

  return { ...state, ...listFor(query.group), hiddenIds, hiddenIdsWithRulings, nothingMatches };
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

// The view itself (`query`) is kept by App, which keeps it in the address
// bar; see useViewInAddress.js and filters.mjs.
function Search({ cardState, triggerSearch, shownCardIds, hiddenIds, query, setQuery }) {
  useEffect(() => {
    triggerSearch(query);
  }, [query, triggerSearch]);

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

  // A chip counts what the list holds of its deck, or would hold if the
  // deck were in it. App passes what the decks that are out would add,
  // after the "Has rulings" switch like the list itself.
  const kindCounts = { ...counts.group };
  for (const [kind, ids] of Object.entries(hiddenIds || cardState.hiddenIds || {}))
    kindCounts[kind] = ids.length;
  const setKinds = (group) => setQuery({ ...query, group });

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
              <KindChips kinds={KINDS} selection={query.group} counts={kindCounts} onChange={setKinds} />
            </div>
            <ShownKinds kinds={KINDS} selection={query.group} onChange={setKinds} />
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
