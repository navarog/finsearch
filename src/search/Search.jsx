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
import { useT } from "../i18n/language";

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

// `state` is the catalogue of the language shown (catalogue.js): the cards,
// and for a language other than English its own text index, name guesser
// and sorting.
export function handleSearch(state, query) {
  const guesser = state.names || names;
  const searchedIds = query.text
    ? (state.searchText || searchText)(query.text)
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
    const all = suggestIds(guesser, query.text, passesFilters);
    const withRulings = suggestIds(guesser, query.text, (id) => passesFilters(id) && hasRulings(id));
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
    filteredCardIds: sortIds(filteredIds, state.allCards, query.sortBy, query.sortOrder, state.locale),
    guessIdsWithRulings: null,
    guessFor: null,
  };
}

// The labels and icons of the panel sections, in the language of the lookup
// `t` (src/i18n/i18n.mjs). The values and how they match are in filters.mjs;
// "group" is shown as the counts in the header. The ranges of points are
// numbers and stay as they are.
const sections = (t) => ({
  expansion: {
    label: t("Expansion"),
    values: { base: { label: t("Base game") }, sr: { label: t("Sharks & Reefs") } },
  },
  zones: {
    label: t("Zone"),
    hint: t("lives in any of"),
    values: {
      sunlight: { label: t("Sunlight"), icon: Sunlight },
      twilight: { label: t("Twilight"), icon: Twilight },
      midnight: { label: t("Midnight"), icon: Midnight },
    },
  },
  length: {
    label: t("Length"),
    values: {
      small: { label: t("Small"), icon: LengthSmall, title: t("Under 50 cm") },
      medium: { label: t("Medium"), icon: LengthMedium, title: t("50 to 149 cm") },
      large: { label: t("Large"), icon: LengthLarge, title: t("150 cm or more") },
    },
  },
  abilityType: {
    label: t("Ability"),
    values: {
      WhenPlayed: { label: t("When played") },
      IfActivated: { label: t("If activated") },
      GameEnd: { label: t("Game end") },
    },
  },
  cost: {
    label: t("Cost"),
    hint: t("paid only with"),
    values: {
      cards: { label: t("Cards"), icon: DrawCard, title: t("Discard fish cards from your hand") },
      eggs: { label: t("Eggs"), icon: FishEgg },
      young: { label: t("Young"), icon: YoungFish, title: t("Young fish") },
      school: { label: t("School fish"), icon: SchoolFish },
      consume: { label: t("Consume"), icon: ConsumeFish, title: t("Played on top of a shorter fish") },
      free: { label: t("Free"), icon: NoCost, title: t("No cost") },
    },
  },
  points: {
    label: t("Points"),
    values: {
      "1-2": { label: "1–2" },
      "3-4": { label: "3–4" },
      "5-6": { label: "5–6" },
      "7+": { label: "7+" },
    },
  },
  coral: {
    label: t("Coral"),
    hint: t("needed in the dive site"),
    values: {
      none: { label: t("None") },
      any: { label: t("Any"), icon: AnyCoral, title: t("Coral of any colour") },
      green: { label: t("Green"), icon: GreenCoral },
      purple: { label: t("Purple"), icon: PurpleCoral },
      blue: { label: t("Blue"), icon: BlueCoral },
    },
  },
  tags: {
    label: t("Tags"),
    hint: t("has all of"),
    values: {
      Bioluminescent: { label: t("Bioluminescent"), icon: Bioluminescent },
      Camouflage: { label: t("Camouflage"), icon: Camouflage },
      Electric: { label: t("Electric"), icon: Electric },
      Predator: { label: t("Predator"), icon: Predator },
      Venomous: { label: t("Venomous"), icon: Venomous },
    },
  },
});

const sortLabels = (t) => ({
  number: t("Number"),
  name: t("Name"),
  points: t("Points"),
  cost: t("Cost"),
  length: t("Length"),
});

function FilterSection({ filter, section, query, setQuery, counts }) {
  const t = useT();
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
              {t("All")}
            </button>
          )}
          <button type="button" className="filter-clear-all" disabled={allOff} onClick={() => setAll(false)}>
            {t("Clear")}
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
function Search({ cardState, triggerSearch, shownCardIds, query, setQuery }) {
  const t = useT();
  const SECTIONS = useMemo(() => sections(t), [t]);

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
                  label={t("Search the cards")}
                  placeholder={t("Search the cards by their names")}
                  onClick={(e) => e.stopPropagation()}
                />
              <div className="search-count-container">
                <Tooltip title={t("Main cards")}>
                  <div
                    className={`search-count ${query.group.main ? "" : "disabled"}`}
                    onClick={toggleGroup("main")}
                  >
                    {counts.group.main}
                    <img src={FishFromHand} alt={t("Cards")} />
                  </div>
                </Tooltip>
                <Tooltip title={t("Starter cards")}>
                  <div
                    className={`search-count ${query.group.starter ? "" : "disabled"}`}
                    onClick={toggleGroup("starter")}
                  >
                    {counts.group.starter}
                    <img src={StarterIcon} alt={t("Starters")} />
                  </div>
                </Tooltip>
                <Tooltip title={t("Forage fish printed on the ocean mat")}>
                  <div
                    className={`search-count forage-count ${query.group.forage ? "" : "disabled"}`}
                    onClick={toggleGroup("forage")}
                  >
                    {counts.group.forage}
                    <span className="forage-label">{t("mat")}</span>
                  </div>
                </Tooltip>
              </div>
            </div>
          </AccordionSummary>
          <AccordionDetails>
            {t("Filter by the abilities")}
            <Tooltip title={t("Search by the icons in the ability powers")}>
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
                  section={SECTIONS[filter.key]}
                  query={query}
                  setQuery={setQuery}
                  counts={counts}
                />
              ))}
              <div className="filter-section" role="group" aria-labelledby="sort-label">
                <div className="filter-header">
                  <span className="filter-label" id="sort-label">{t("Sort by")}</span>
                  <div className="filter-header-buttons">
                    <button
                      type="button"
                      className={`sort-order-toggle ${query.sortOrder === "desc" ? "active" : ""}`}
                      onClick={() =>
                        setQuery({ ...query, sortOrder: query.sortOrder === "asc" ? "desc" : "asc" })
                      }
                      aria-label={query.sortOrder === "asc" ? t("Sort order: ascending") : t("Sort order: descending")}
                    >
                      <SortIcon sx={{ fontSize: 20 }} />
                      {query.sortOrder === "asc" ? t("Ascending") : t("Descending")}
                    </button>
                  </div>
                </div>
                <div className="row">
                  {Object.entries(sortLabels(t)).map(([sortBy, label]) => (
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
                  onClick={() => setQuery({ ...defaultQuery(), text: query.text, language: query.language })}
                >
                  {t("Reset filters and sorting")}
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
