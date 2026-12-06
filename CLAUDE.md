# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

FinSearch is a React SPA for searching and filtering the cards of Finspan, a board game with cards. It's a purely static client-side app — all card data lives in `src/assets/cards.json`, indexed at runtime with FlexSearch for instant search results. There is no backend.

## Commands

```bash
npm start          # Dev server at http://localhost:3000
npm test           # Jest in watch mode (src/ForageFish.test.js, src/Filters.test.js, src/rulings/RulingItem.test.js; the workflow runs them once)
npm run test:data  # Node's built-in test runner over test/ (card data checks)
npm run build      # Production build to /build (CI=false to suppress warnings as errors)
npm run start-prod # Build + serve production build locally
```

Browser and visual tests (see "Testing" in README.md):

```bash
npm run build && npm run test:e2e # Playwright smoke tests on the production build served under /finsearch/, desktop and phone; analytics blocked
npm run visual:diff -- --base <base build> --head build  # HTML report of changed pixels per view; reports only
```

`npm run test:data` (above) also runs `test/data-contract.test.mjs`: cards.json fields, ids, icon and silhouette files, unused assets and publisher card counts. `test/fixtures/card-ids.json` maps each id to its card name; after an intended change run `UPDATE_CARD_IDS=1 npm run test:data`. Known data problems are listed in `KNOWN_DEFECTS` / `KNOWN_ORPHANS` at the top of `test/data-contract.test.mjs`.

Deployment is automatic: every push to `main` triggers GitHub Actions to build and deploy to GitHub Pages at `/finsearch`.

## Architecture

**Data flow:**
1. `App.js` loads all cards from `cards.json` and manages filtered results via `useReducer`
2. `Search.jsx` builds a FlexSearch index over card fields and applies multi-dimensional filters; when the text matches nothing it offers the closest names (see "Name suggestions")
3. Filtered cards are passed back to `App.js` and rendered via `react-infinite-scroll-component`

**Component tree:**
```
App.js           — root state, holds allCards + filteredCards and the view (useViewInAddress), passes dispatch and the view to Search
  Search.jsx     — all filter UI; owns the FlexSearch index; emits filtered card arrays upward
    textSearch.mjs      — the FlexSearch index (no React)
    filters.mjs         — filter, count, sort and query-string rules (no React)
    useViewInAddress.js — keeps the view in the address bar (see "View in the address")
    catalogue.js        — the cards in the language shown (see "Languages")
    EmojiTextField.jsx  — text input with inline SVG icons
    EmojiButton.jsx     — icon buttons that append an `[Icon]` token to the search text
  InfiniteScroll
    Card.jsx     — renders a single card with background image + ability icons
```

**Filters and sorting:** the rules live in `src/search/filters.mjs` (pure functions, tested by `test/filters.test.mjs` under `npm run test:data`); `Search.jsx` only draws them. Text search (name, latin name, ability text) runs first, then the filters: deck (main/starter/forage, the header counts), expansion, zone (lives in any selected zone), length (small < 50 cm, medium < 150 cm, large), ability type, cost (shows fish paid only with the selected resources; "consume" and "free" are chips too), points (1–2, 3–4, 5–6, 7+), coral needed (none/any/green/purple/blue), and tags (has all selected). Sort by number, name, points, total cost or length, either way; ties stay in number order and entries without a value stay last. A filter on something the forage fish do not have (ability, cost, points, coral, tags) hides them. Chip counts count the cards on screen, without the forage fish. The view is kept in the query string (`?zone=twilight&sort=points&order=desc`), so links can be shared and Back works; see "View in the address".

## View in the address

- The search text, every filter of the panel, the decks the header counts choose (see "Count chips") and the sorting are kept in the query string, so a link shows the same list and a reload keeps it; e.g. `?find=shark&zone=twilight&sort=points&order=desc`. The "Has rulings" switch is not part of it
- The query-string functions at the end of `src/search/filters.mjs` write and read it (pure functions, tested by `test/filters.test.mjs` and `test/address-guards.test.mjs`); default values are left out. A new filter needs an entry in `FILTERS`
- `src/search/useViewInAddress.js` keeps the view in App and syncs the address: each filter or sorting change is a Back step; typing replaces the entry and adds none. App passes `query` and `setQuery` to Search, and works out the first list from the view in the address, so a link never shows the full list first
- Parameters that are not the view's (`utm_source`, say) stay in the address as they came, in front of the view. A browser refuses a change of the address when there have been too many in a short time (Safari throws, Chrome drops the change without an error); the hook looks whether the address took the change and tries again a second later
- The search text is `find`. It was `q` at first, and links with `q` have been shared: an address with `q` and no `find` opens the same search, `q` is never written, and it is taken out of the address like a parameter of the view (with both, `find` is the search). The address that was opened is put right when the page loads, before anything is drawn
- Google Analytics must learn nothing of the view; before the view was kept in the address its tag was told the one page's address once per visit. Google's tag learns of an address in five ways, and each has its guard:
  - the address of its hits: App gives `setPageAddress` (`src/consent/consent.js`) a function, so the tag is told the address without the view's parameters, put together the way the tag does it by itself (`addressWithoutView` in `filters.mjs`). The tag uses the address given with `config` for every hit that names none of its own
  - a search in the address bar: with "Site search" on in the Analytics property, the tag looks in the address bar itself when it starts, for `q`, `s`, `search`, `query` and `keyword`, and sends the value as a search term. So no parameter the site writes has one of those names, and a test in `test/address-guards.test.mjs` holds the list. An old link says `find` before the tag can start; should the browser refuse that change, App does not draw `ConsentBanner`, which is what asks for the tag, until the address is right
  - a change of the address: the hook changes it with the History methods it took when the page loaded, before a tag could wrap them, and stops `popstate` at its own listener. With "Page changes based on browser history events" on, the tag counts changes of the address as page views; it is shown none. Do not call `window.history.pushState` or `replaceState` anywhere else, and do not listen for `popstate` elsewhere: it does not arrive
  - a return from the browser's back/forward cache (`pageshow` with `persisted`): the tag can report a page view of the address bar as it is at that moment. The hook's listener runs first and takes the view out of the address while the event is passed round; the view is put back right after. The event is not stopped, because the tag needs it to go on counting the time on the page; only when the browser refuses the change is it stopped
  - the referrer: links to the sister sites, which are on this site's origin, get `referrerPolicy="origin"` while the address holds a view
  - the second, third and fourth way are the tag's only while "Enhanced measurement" is on in the Analytics property. It was on for this site until 4 December 2026 and can be switched on again in a minute, so the guards stay whatever the setting says
- A new parameter of the view must be in `FILTERS` (or `VIEW_PARAMS`), or it is sent to Google, and must not have one of the five names above
- The same approach as expeditions' and wyrmsearch's `src/search/address.mjs`; `e2e/address.spec.mjs` covers reload, a copied link, Back and Forward, old links, a refused change, and the analytics points with a stand-in for Google's tag. The stand-in plays what the tag served for this site did on 4 Dec 2026; it does not follow a change of Google's tag or of the Analytics settings by itself

## Counting visits

- Two counts, kept apart (README, "Counting visits"). Google Analytics counts only a visitor who accepted the question (`src/consent/`); before an answer and after "Decline" nothing is asked of Google, and nothing here changes that. The count without cookies runs for every visitor of the published site, at GoatCounter: `src/count/count.mjs`, the site's own sender. No script of the counter's is loaded or copied
- It sends one request for each page load, when the page is first seen: a `POST` to the count address with `p=/`, with `r=<host>` when the visitor came from another site, and with `b=153` from an automated browser. Every word in it is fixed in the code. The sender reads the host name of the page's address and nothing else of it; of the referring page it passes on the host alone (a sister site by its address without its view); it never reads the search, the filters, the fragment or the title. `fetch` is used because it can say "no cookies" (`credentials: "omit"`) and "no referrer" (`referrerPolicy: "no-referrer"`); `sendBeacon` and an image cannot. Do not add a parameter, a header or a body, and do not listen for changes of the address
- It sets no cookie and writes no storage. Keep it so: no "already counted" mark in the browser. Once for each page load is kept in memory
- Only the published site counts: nothing is sent unless the page's host is `navarog.github.io`, nothing inside a frame, nothing without a count address. `counting()` says whether a count is sent, and `send` asks the same
- The count address is one line of `public/index.html`, `<meta name="count-visits" …>`; taking the line out switches the count off, and no test has to change for it (the count's browser tests write this site's address into the page themselves; the one test of the build as it is skips). No count address stands in `src/`, and `test/count.test.mjs` holds that
- Page views are not counted yet. The line under it, `<meta name="count-views" content="" />`, is empty, and while it is, nothing at all is sent for a view or an event. That one line switches them on: its content becomes `https://navarog.goatcounter.com/count`, a counter's site without sessions that all the card searches share (`test/count.test.mjs` takes no other address there). Set it only once that site has "Sessions" switched off: with sessions on it counts a view once in eight hours, and nothing says so. Every page load then also sends `p=finsearch-view-list&e=true` there, and the page's line names the page view by itself. Because that site is shared, every name sent to it begins with the site's own: `countView(own, kind)` sends `<own>-view-<kind>` and `countEvent(own, name)` sends `<own>-<name>` (this site has no events). The counter does not know a parameter `ns`; never send one
- The words follow what is sent (`countLine(t)` in `count.mjs`, through the lookup): where a count is sent the question says first what is counted and its heading asks about Google Analytics by name, and the footer has the same line above "Analytics choice"; where nothing is counted both are as they were. One sentence for visits, one that names the page view and is said only where the second address is set. `test/consent-words.test.mjs` holds both whole. A change of what is sent is a change of the sentence, and the reverse; "your country" is what the counter makes of the internet address, so the sentence also rests on the counter's own settings, which are not in this repository
- Tests never reach the real count address. A browser of the suite stops every request to a host that is not the site's own (`context.elsewhere` in `e2e/fixtures.mjs`); a context made by hand has to do the same itself (`freshBrowser` in `e2e/address.spec.mjs`, `capture` in `scripts/visual-diff.mjs`). The count's tests show the build as the published site (`test.use({ site: "published" })` as it is built, or `"visits"`, `"views"`, `"no address"` with the page's count lines written by the fixtures): the fixtures answer `https://navarog.github.io/finsearch/` from `build/` and the counter by a stand-in that keeps what it is sent (`context.counted`). `e2e/consent.spec.mjs` runs in two more projects that way. Every claim that something is not sent has a control beside it that makes the stand-in speak
- `src/count/count.mjs`, `e2e/count.spec.mjs` and `test/count.test.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/consent.test.mjs` pins the first two. What differs between the sites is the line in `public/index.html`, the site's name in `countVisit(…)` in `src/App.js`, and `e2e/count.site.mjs` (here: an address with a word in every parameter of the view, a short list, a chip of every group of the filter panel, and the "Has rulings" switch among the controls beside the question)

## Count chips
- The chips beside the search field count the list by deck and choose the decks in it. With every deck in the list a click on a chip shows its deck alone; after that a click adds a deck or takes it out, and taking out the last one brings all back. So the starters alone are one click, and the list without the starters is a click on each of the other two chips. `src/kinds/kinds.mjs` holds the rule and every sentence the page says about it, each a text of the lookup (see "Languages"; pure functions, tested by `test/count-chips.test.mjs`)
- `src/kinds/Kinds.jsx` draws the chips (`KindChips`), the line under them that says which decks are shown, with "Show all" (`ShownKinds`), and the note above the cards for an empty list whose matches are of decks that are out, with a button that shows them (`HiddenMatches`). `KINDS` in `Search.jsx` is this site's list: for each chip its key in `query.group`, its words in English (`one`, `many`, `tip`), the same words through the lookup (`says(t)`, which `test/i18n.test.mjs` holds against them) and what it draws after its number (`face`, which may be a function of the count and the lookup)
- A chip of a deck that is out keeps a number: what the deck would add to the list. `handleSearch` works the list out once more for each deck that is out (`hiddenIds`), and the note counts the same. `hiddenIdsWithRulings` is the same after the "Has rulings" switch, which the chips and the note follow like the list does
- The state shows without a tooltip and not by colour alone: the number of a deck that is out is grey (a colour, `#595959`, not an opacity, so the text keeps 4.5:1, also on the grey the panel's header turns while the search field or a chip has the keyboard) and its icon is faded, a deck that was picked has a fill with a thin line round it (the line keeps 3:1 against the header, also against the grey one, where the fill alone does not show; under 700px both are drawn closer to the chip, so that two picked chips side by side do not meet), and the line under the chips says it in words. Each chip is a `<button>`; `aria-pressed` is true when its deck was picked, and its name says the count, whether the deck is hidden and what a click will do ("15 starter cards: show only starter cards", "200 main cards, hidden: also show main cards"). `e2e/count-chips.spec.mjs` measures both contrasts with `e2e/contrast.mjs` (see "Readable text")
- A chip's tooltip says what a click on it will do. A press on a chip shuts it, and it stays shut until the pointer and the keyboard have left the chip (`quiet` in `Kinds.jsx`): the press brings the line with "Show all" up under the chips, and where there is no room above a chip (a narrow window, a page scrolled a little) the tooltip opens below it, over that line
- On a touch screen (`pointer: coarse`) a chip takes a press in an area of at least 44 by 44 px round it: the chip's `::after` covers the chip's place in the row (`.kind-chip-place` in `Kinds.jsx`, as high as the row) and half the gap to each neighbour, which the site's own stylesheet names `--kind-gap`. The areas of two chips meet and do not overlap, they end before the search field and the arrow that opens the panel, a chip too narrow for 44 px gets the room it lacks, the chip's own box, look and focus ring stay as they were, and with a mouse nothing changes. `e2e/count-chips.spec.mjs` taps the corners of each area and the arrow's edge beside the chips. Keep the rule for the pressed arrow in `Kinds.css`: it draws nothing, and without it Chromium, which gives a finger's press to the nearest control under the finger, gives a press on the near side of the arrow to the last chip
- The address is as it was: `deck` lists the decks in the list, so a link from before opens the same list
- `src/kinds/` and `e2e/count-chips.spec.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/count-chips.test.mjs` pins their checksums. What differs between the sites is in `e2e/count-chips.site.mjs`

## Readable text

- The search panel's own text is held to the contrast line of WCAG 2 (4.5:1, or 3:1 for large text) by `e2e/readable-text.spec.mjs`, which reads the computed colours in the browser (`e2e/contrast.mjs`). `e2e/contrast.spec.mjs` holds that reading against colours whose contrast is known; both files are the same in wyrmsearch, finsearch and expeditions, and `test/readable-text.test.mjs` pins them. A new label, chip or button in the panel has to reach the line in each of its states; a button that cannot be pressed has none. The check also fails on a text it cannot judge: one over a picture or gradient, or a colour it does not read (it reads hex, `rgb()` and `color-mix(in srgb, …)`; not `oklch()` and the like). The count chips beside the field and the card faces are not checked

## Card Data

Master data is `scripts/cards.xlsx`. The `scripts/cards_to_json.py` Python script (requires pandas) converts it to `src/assets/cards.json`. After changing card data, re-run the script and commit the updated JSON.

Card object shape: `id`, `name`, `latin`, `group`, `length`, `points`, `cardCost`, `eggCost`, `youngCost`, `schoolFishCost`, `consuming`, `sunlight`, `twilight`, `midnight`, `abilityType`, `ability`, tags (`Predator`, `Bioluminescent`, `Camouflage`, `Electric`, `Venomous`: counts, usually 0 or 1, rendered as that many icons), `band` (null/blue/green/purple), `description`, `expansion` (base/sr), `coralCost` (null or `"<color>:<count>"`, e.g. `"any:2"`), `diveSite` and `startingToken` (forage fish only, see below).

**S&R expansion fields:** `expansion: "sr"` marks S&R cards (IDs 136–215: 75 main + 5 starter). `coralCost` is the coral a reef fish needs in its dive site; `getZoneIcons()` in `Card.jsx` draws that many coral icons next to each zone icon. `band` sets the card background colour.

**Forage fish:** `group: "forage"` marks the three fish printed on the ocean mat (IDs 216–218: Catalina Goby, Showy Bristlemouth, Glasshead Grenadier). They are not cards. They have no cost, points, ability or silhouette. `diveSite` is left/middle/right, and `startingToken` is `"egg"` where the mat prints a starting egg. `Card.jsx` draws them with a "Forage fish" panel and a dashed border. The main, starter and expansion counts and the card count in the site description leave them out. `Search.jsx` adds the extra search words "forage fish forager ocean mat" for them. `cards_to_json.py` reads `points` as nullable integers, so their empty points do not turn every card's points into floats.

## Assets

- `src/assets/backgrounds/` — card background images (WebP with PNG fallbacks)
- `src/assets/silhouettes/` — per-card fish silhouettes
- `src/assets/icons/` — SVG icons for abilities, zones, and tags

Use `scripts/webp.sh` to batch-convert new PNG/JPG assets to WebP (quality 25, mode 6).

## Icon Tokens

An `[Token]` in card text is drawn with `src/assets/icons/<Token>.svg` (`processAbilityText()` in `Card.jsx`; the search box and icon buttons use the same names via `ALLOWED_EMOJIS`). The cost strip and zone strip map card fields to icons in `getCostIcons()` and `getZoneIcons()`. `npm run test:data` checks that every token in `cards.json` has an icon file.

**The token names do not match the game terms.** Go by the picture and the rulebook's "Ability Iconography" page, not by the file name. The ones that are easy to get wrong:

| Token | Picture | Meaning in the rules |
|---|---|---|
| `[Discard]` | fish skeleton | Gain any card from your discard pile to your hand ("scavenge"). It does **not** mean "discard a card". |
| `[DrawCard]` | plain dark blue card | Cost: discard a fish card from your hand. Benefit: draw a fish card. |
| `[ConsumeFish1]`, `[ConsumeFish2]`, `[ConsumeFish3]` | 1, 2 or 3 fish cards with a red torn edge | Consume: tuck a shorter fish from your hand under this fish. In GAME END text: "N fish under this one". |
| `ConsumeFish` | the same torn card, upright | Used by the cost strip for the `consuming` field (the card must be played on top of a shorter fish) and as a search icon button. Not used in ability text. |
| `[FishFromHandConsume]` | fish card over a torn card | S&R: a fish in your ocean consumes a shorter fish from your hand. |
| `[FishFromHand][ArrowDown]` | fish card + arrow | Play a fish from your hand, paying its cost (the rulebook prints this as one icon). |
| `[FreePlayFishFromHand]` | fish card with a "no" sign | Play a fish from your hand for free. |
| `TuckedCardSolo` | same picture as `ConsumeFish` | Not used in the data. |

The icon tokens in the data, `[Discard]` in particular, are right as they stand: the S&R cards were reviewed one by one against the publisher's card PDFs in April 2026 (`scripts/sr/sr_review_report.md`), and the S&R rulebook's own example card, Furry Coffinfish (id 157), shows the fish skeleton that `[Discard]` draws. Do not "fix" `[Discard]` to `[ConsumeFish]` or similar because of the names; that would change the icons on screen. If you rename icons, rename the file and every token together, and compare screenshots before and after.

## Ability Text Format

- **Wave points**: a GAME END bonus must start with the number: `"5 [Wave] if [AnyCoral][AnyCoral][AnyCoral] in ALL your dive sites"`. If text comes before `N [Wave]`, the text pattern in `abilityPieces()` (`src/card/abilityText.mjs`, which `processAbilityText()` draws) swallows the number.
- **`also, if`** (IfActivated only): `"[Cost] also, if [Coral][Coral][Coral] in this dive site: [Reward]"`. `getAbility()` splits at `also, if` into two ability boxes (at the words the language shown has for it; see "Languages").
- **Condition before `only`**: `"[FreePlayFishFromHand][Bioluminescent] only"`.
- **`if no`**: `"[FreePlayFishFromHand] if no [AnyCoral] in this fish's dive site"`.
- **All players**: `"(all players) [Icon]...[AllPlayers]"`, e.g. `"(all players) [GreenCoral][GreenCoral][AllPlayers]"`. Base-game egg abilities end in `on each`: `"[FishEgg][ArrowDown][Predator] on each"`.
- **Zones**: `getZoneClass()` builds a class such as `"stm"` from the initials of `sunlight`/`twilight`/`midnight`; `.zones.s`, `.st`, `.stm`, `.tm`, `.t`, `.m`, `.sm` in `Card.scss` set the alignment. `midnight: 2` draws `PlayFishBottomRow` instead of `Night` (ids 44, 77, 186, 209).
- **IDs are not alphabetical**: S&R ids 136–215 mostly follow the alphabet, but not always (161 Great Barracuda, 162 Great Hammerhead, 163 Gray Reef Shark). Match cards by name, not by position.

## Rulings

- `scripts/rulings/` holds Stonemaier's public answers (comment threads and the two FAQ boxes) and `rulings.json`, the rulings: short summaries of those answers, drafted with a language model in December 2026 and each read against the answer it links to in a second, separate reading by a model. Not all of them have been read by a person. See its README.md for that, for who counts as the publisher and for the rules for writing one.
- `node scripts/rulings/build.mjs` writes `src/assets/rulings.json` (high-confidence card rulings only, keyed by card id) and `scripts/rulings/pending.json`. `node scripts/rulings/review.mjs <out.html>` writes a review page with every ruling beside its quotes.
- `npm run test:data` checks card ids and names, source links, that each quote is in the cited comment, and that nothing pending is shown.
- `src/rulings/` renders the gavel marker, the rulings dialog and the "Has rulings" switch; `App.js` applies that filter after the search and passes the cards left on screen to `Search.jsx` as `shownCardIds`, so the header and panel counts follow the switch. Rulings about the ocean mat attach to the three forage fish entries (ids 216-218).
- `src/rulings/RulingItem.jsx` draws one ruling of the dialog with its note: an ⓘ at the ruling's top right corner that says the text is a summary of the publisher's answer, drafted with a language model, and holds the ruling's source links, so the answer itself is one press from the note. `src/rulings/note.mjs` has the rule for when a note is shown (one at a time; a look while the pointer rests on the ⓘ or the keyboard is on it, or opened on purpose by a press, which stays until the ⓘ, Escape or another ruling's ⓘ shuts it), its words, each a text of the lookup (see "Languages"), and what counts as a link to the publisher's site. On a touch screen and on a window under 700px (`IN_PLACE`) the note stands in the list, between the ruling's text and its links, and a press elsewhere leaves it, so that the list does not move under a finger; on a wide window with a mouse it floats under its ruling, or above it where there is no room below, and a press elsewhere shuts it. It lies over its own ruling only on a window too low for a box either under or above it. Escape closes the note and leaves the dialog open. A note that opens in the list moves the list under the pointer that opened it, and so does a scroll of the dialog; a browser then reports that the pointer has left the ruling, or has come to an ⓘ, though it has not moved. So the pointer opens and ends a look only by moving: `useRulingNotes` tells each ruling when the pointer has moved to another place of the window and when it has left the window, and the part listens to no other pointer event for it. Moving on an ⓘ shows its note. The look lasts while the pointer is on the ruling or its note, beside them in the dialog, or where the ⓘ stood when the pointer opened the note (`withRuling`): the ⓘ stands half in the dialog's margin, so after the list has moved the pointer is in one of the last two places, and a hand is not still. Without them a note opened by the pointer on a narrow window shuts and opens in turns. The ⓘ takes a finger's press in 44 by 44 px, in a column of its own beside the ruling's text. The links under the text, and the note where it stands in the list, keep the ruling's whole width, so a source link takes one line on a phone wherever it did before there was a note (`RulingItem.css` says how the press areas stay clear of the links and of each other). Every ruling shown gets the note and a ruling added to `rulings.json` needs nothing for it; keep the note's words true of every text shown. Those two files, `RulingItem.css`, `RulingItem.test.js` (Jest) and `e2e/ruling-note.spec.mjs` are the same in wyrmsearch and finsearch; `test/ruling-note.test.mjs` pins their checksums, checks that every ruling shown has a link to the publisher's site, and holds these notes to how the texts were written

## Footer

- `src/footer/Footer.jsx` renders `SiteNote` (the links to the sister sites above the cards, visible at once) and `Footer` (after the last card, only once the whole list is shown, so infinite scroll does not push it away)
- The notice "This is not an official Stonemaier Games app and has no official connection to Finspan" stands in the footer only, in the words of Wingsearch's footer: a plain line of its own, the last one before the "Analytics choice" link (on the published site the count's line stands between the two; see "Counting visits"). `e2e/footer.spec.mjs` checks that nothing above the cards says it
- `src/footer/sites.json` is the shared list of the four card searches; keep it identical in wyrmsearch, finsearch and expeditions (`test/footer.test.mjs` pins it)
- `e2e/footer.spec.mjs` checks the footer in the browser (`npm run build && npm run test:e2e`)

## Name suggestions

- When the text matches no card at all, before any filter, `handleSearch` in `Search.jsx` shows the closest names instead, under a note that says they are a guess ("Nothing matches “anglerfsh”. Showing the closest names instead."). A text that matches anything keeps its own result, even an empty one after the filters
- `src/suggest/suggest.mjs` is the matcher: wingsearch's edit distance over runs of words of each fish's name (not the latin name), six guesses chosen from the closest sixty after the panel's filters; the six closest with rulings are chosen apart, as `guessIdsWithRulings`, which App uses for the "Has rulings" switch and its count. `SuggestionNote.jsx` draws the note; App shows it above the cards
- `src/suggest/` and `scripts/typo-fixture.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/typo-search.test.mjs` pins their checksums, measures the typo set in `test/fixtures/typo-search.json` and checks the control queries against `test/fixtures/typo-controls.json`, with the counts in `test/fixtures/typo-measured.json`. After an intended change to the card data, and only in that commit, run `node scripts/typo-fixture.mjs` and `UPDATE_TYPO_SNAPSHOT=1 npm run test:data`, and check the diff of the two fixtures (README, "Testing"). Never re-record them in a commit that changes the search code
- The text index is in `src/search/textSearch.mjs`, so the test runs the same search in Node

## Analytics and the consent banner

- Google Analytics is not in `public/index.html`. `src/consent/consent.js` loads Google's tag (the same snippet, the same id) only after the visitor presses "Accept"; before an answer and after "Decline" nothing is requested from Google
- The answer is kept in `localStorage` under `<site>.analytics-choice` (`granted` or `denied`, with the date) and asked again after 180 days, like wingsearch's banner; the card searches share the `navarog.github.io` origin, hence the site in the key. No cookie is written for it
- `src/consent/ConsentBanner.jsx` sits in the page between the search panel and the cards, so it never covers them; the footer's "Analytics choice" button brings it back
- `src/consent/` and `e2e/consent.spec.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/consent.test.mjs` pins their checksums and this site's measurement id

## Languages
- The site ships English only; `src/i18n/` is the plumbing for more (README, "Languages"). Every text of the interface goes through the lookup: `const t = useT()` in a component, then `t("Close")`, `t("Team {number}", { number })`, `t.plural(count, one, other)`, `t.rich(text, { tag: (parts, key) => … })`, `t.symbol(name)` for the `alt` of a card symbol, `t.upper(text)`, `t.list(words)` for "a, b and c" by the language's rule. A note after a bar tells apart two texts that read the same in English (`"mechs|after the number on its chip"`); it is never shown. `t.rich` gives a list of pieces with each value a piece of its own, which is how the page was put together before; the links above the cards and in the footer go through it (`{game} cards` in `src/footer/Footer.jsx`), because a browser draws the line under a link piece by piece, and only from the same pieces are they drawn to the pixel as they were
- English is what the code says: a text is looked up by its English wording. Call the lookup `t` and write the text out in double quotes where it is looked up; `node scripts/i18n-texts.mjs` lists the texts from that, and `test/i18n.test.mjs` fails on a call that names no text. A table of labels is a function of `t` (`sections(t)` in `src/search/Search.jsx`); so are the words of each count chip (`says(t)` in `KINDS`)
- A language is `public/i18n/<code>.js`, named in `public/i18n/languages.js` (empty today), fetched by the browser's `import()` only when an address asks for it (`src/i18n/files.js`, a part of its own because a browser too old for `import()` cannot read a script that holds one). `src/search/catalogue.js` lays its card texts over the English cards by id and builds the text index and the name suggestions from them; App hands that catalogue to `handleSearch` as its state
- `lang` is a parameter of the view (`src/search/filters.mjs`): an address that names a language is shown in it, one with a search text and no language is English, and `lang` is written only where the address would be read as another language without it
- Google's tag must learn nothing of the language. The five guards of the address cover `lang`. Two more ways: the tag reports the address of a clicked link to another site, so no link may hold the language (use a button that builds the address when pressed); and it reads the page's title, so the title is the same in every language: never set `document.title`, and keep the title, the description and the preview texts in `public/index.html` out of the lookup
- `src/i18n/`, `scripts/i18n-texts.mjs`, `e2e/made-up-language.mjs` and `test/i18n.test.mjs` are the same in wyrmsearch, finsearch and expeditions (the test pins the checksums). `e2e/i18n.spec.mjs` runs the site in a made-up language that lives in the tests only; a new text that does not go through the lookup fails it
