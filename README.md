# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Testing

There are three kinds of checks. None of them changes the app.

**Card data** (`test/`, Node's built-in test runner, no browser):

```sh
npm run test:data
```

This runs every `test/**/*.test.mjs` file. `test/data-contract.test.mjs`
checks `src/assets/cards.json` against what the app reads: required fields and allowed values, unique ids, an icon file for every `[Icon]` in card text, a silhouette for every card, no unused image files, and card counts against the publisher's component lists.
`test/fixtures/card-ids.json` records which card each id means. If a change
to an existing id is intended (a corrected name, say), update it with
`UPDATE_CARD_IDS=1 npm run test:data` and commit the file. Adding cards needs
no update. Known data problems are listed at the top of
`test/data-contract.test.mjs`; delete an entry once the card is fixed.

**Browser smoke tests** (`e2e/`, Playwright) against the production build,
served locally under `/finsearch/`, at 1280×800 and 390×844:

```sh
npx playwright install chromium   # once; on a fresh Linux machine add --with-deps
npm run build
npm run test:e2e
```

They block Google Analytics, so a test run never sends a hit, and fail on
console errors or broken requests for the site's own files.

`e2e/consent.spec.mjs` checks the analytics question: no request to Google
before an answer or after "Decline", the tag after "Accept", the answer kept
after a reload, the footer link that asks again, the keyboard, and that the
banner covers neither the search box nor the first row of cards.
`src/consent/` and that spec are the same in the three React repos;
`test/consent.test.mjs` pins them, like the footer's list of sites.
`test/consent-words.test.mjs` holds the sentence in that banner to what
Google's tag sends by itself. The sentence describes the tag as Google served
it on 4 Dec 2026 at 09:34 UTC, with "Enhanced measurement" switched off in
the Analytics property: a page view on each page load and the time spent on
the page when it is left, each with the address without the search and the
filters (the next paragraph says why). If a module of Enhanced measurement
is switched on again the tag sends more (scrolling and clicks on links to
other hosts, when the modules were on that morning), and the sentence has to
be measured and written again. The test fails if the sentence promises that
nothing else is collected, or that nothing is sent after "Decline": a later
"Decline" from the footer does not stop a hit the tag already holds.

`test/address-guards.test.mjs` and `e2e/address.spec.mjs` check the view in
the address (`test/filters.test.mjs` has the filters themselves). The search
text, every filter and the sorting are kept in the query string
(`?find=shark&zone=twilight&sort=points&order=desc`), so a link shows the
same list, a reload keeps it, and Back and Forward step through the changes.
The data test covers the query-string functions of `src/search/filters.mjs`:
every switch written and read back with other parameters around it,
parameters of others kept letter for letter, old links that name the search
text `q`, and no parameter with a name that Google's tag reads from the
address bar as a search. The browser test covers a reload, a copied address
in a fresh browser, Back and Forward, old links, and a browser that refuses
to change the address. It also checks that Google Analytics is told nothing
of the view: in place of Google's tag, which a test must not load, a
stand-in reports every address it is given or can see, the ways Google's tag
for this site was seen to learn of one, and it is told the address without
the view. `CLAUDE.md`, "View in the address", says how that is kept.

`test/count-chips.test.mjs` and `e2e/count-chips.spec.mjs` check the count
chips beside the search field. With every kind in the list a click on a chip
shows its kind alone; after that a click adds a kind or takes one out, and
taking out the last one brings all back. The line under the chips says in
words which kinds are shown and has "Show all"; a search that finds nothing
because its matches are of a kind that is not in the list says so above the
cards and offers that kind in one click. The data test covers the rule for
every selection (`src/kinds/kinds.mjs`), the words the page says, and that
every click leaves a view the address writes and reads back as before. The
browser test clicks every chip at both sizes and with the keyboard, reads
the names and states a screen reader is given, measures the contrast of the
chips' text in every state and of the line round a picked chip (with
`e2e/contrast.mjs`, see below), clicks each chip at its middle on a first
visit, checks that the chips do not move when the line under them comes and
that a press on a chip shuts its tooltip, and opens links that leave kinds
out. On a touch screen a chip takes a press anywhere in the 44 px round
its middle: the test taps the four corners of that area for every chip
and the middle between two chips, and checks that with a mouse a chip
takes a click on itself and no further.
`src/kinds/` and that spec are the same in the
three React repos and pinned by the data test; `e2e/count-chips.site.mjs`
holds what differs between them.

`test/ruling-note.test.mjs`, `src/rulings/RulingItem.test.js` and
`e2e/ruling-note.spec.mjs` check the note beside each ruling. A small ⓘ at
a ruling's top right corner shows, when the pointer rests on it, when the
keyboard reaches it or when it is pressed, that the text is a summary of
the publisher's answer, drafted with a language model, and that the answer
itself is at the source, with the ruling's source links in the note as
well. On a touch screen and on a window narrower than 700 px the note
stands in the list, between the ruling's text and its links; on a wide
window with a mouse it floats under the ruling, or above it. The data test
covers the rule for when a note is shown and its words
(`src/rulings/note.mjs`), that every ruling shown has a link to the
publisher's site (a link is judged by its form and never opened), and what
the repository's notes say about how the texts were written. The Jest test
(`npm test`) draws the dialog and covers the press, the pointer, the
keyboard and Escape, which closes the note and leaves the dialog open. The
browser test does the same at both sizes with a mouse, a finger and the
keyboard, on a first visit with the analytics question unanswered, and
checks that the note stays inside the window and covers neither its
ruling's text nor its links, that the ⓘ takes a finger's press in 44 by
44 px that meet no other press area and no link, the contrast, and the
made-up language. On a narrow window with a mouse it moves the pointer by
a pixel where it rests on the ⓘ, and the note has to stay; on phones 360
and 320 px wide it counts the lines of each link of the note against the
same link under the ruling. It lets no request leave for another host.
Those three files, `src/rulings/note.mjs`, `src/rulings/RulingItem.jsx` and
`src/rulings/RulingItem.css` are the same in wyrmsearch and finsearch; the
data test pins them.

`test/typo-search.test.mjs` checks the name suggestions (`src/suggest/`):
when a search finds nothing, the closest names are shown under a note that
says they are a guess. It runs the site's own text search over the typo set
in `test/fixtures/typo-search.json` (misspellings of every name, made by
`node scripts/typo-fixture.mjs`) and fails if fewer of them find their entry
than when the suggestions were added, or if a control query returns anything
other than what it did before (`test/fixtures/typo-controls.json`).
`src/suggest/` and `scripts/typo-fixture.mjs` are the same in the three React
repos and pinned by that test; `e2e/typo-search.spec.mjs` checks the note in
the browser.

After an intended change to the card data (a new card or tile, a corrected
name) that test fails on purpose, because the typo set, its counts and the
control results move. In the commit that changes the data, and never in one
that changes the search code, run:

```sh
node scripts/typo-fixture.mjs             # rewrite the typo set
UPDATE_TYPO_SNAPSHOT=1 npm run test:data  # re-record test/fixtures/typo-measured.json and typo-controls.json
```

and read the diff of those two files: it shows what the data change did to
the search. The test itself, the same in the three repos, does not change.

`e2e/readable-text.spec.mjs` checks that the search panel's own text can be
read: the field's label while the field is in use, and every label and button
of the filter panel as it opens and with every group cleared. It reads the
colours the browser computed for each text and for the ground under it and
requires the contrast line of WCAG 2: 4.5:1, or 3:1 for large text. A button
that cannot be pressed has no line there and is left out; the count chips
beside the field and the faces of the cards are not looked at. A text the
reading cannot judge fails the check too: one over a picture or a gradient,
or one whose colour is written in a way it does not read (`oklch()`, for one).
`e2e/contrast.mjs` does the reading, and `e2e/contrast.spec.mjs` holds it
against colours whose contrast is known; both are the same in the three React
repos and pinned by `test/readable-text.test.mjs`.

**Visual comparison** of two builds, for example `main` and your branch.
It takes the same screenshots of both, then writes
`visual-diff-report/index.html` with the images side by side and the share
of changed pixels per view. It only reports; it does not fail. It compares
pixel by pixel without lining content up, so a small shift high on the page
(a taller header, say) marks everything below it as changed; the side-by-side
images show the cause.

```sh
git worktree add ../finsearch-base main
(cd ../finsearch-base && npm ci && npm run build)
npm run build
npm run visual:diff -- --base ../finsearch-base/build --head build
git worktree remove ../finsearch-base
```

## Languages

The site is in English and ships no other language. What is here is the
plumbing for more: a visitor sees no difference, and there is no control to
pick a language yet.

**The lookup.** Every text of the interface goes through
`src/i18n/i18n.mjs`, which has no dependency. English is what the code
says: a text is looked up by its English wording, and a language that has no
translation for it shows the English. A component gets the lookup with
`useT()` (`src/i18n/language.js`) and is drawn again when the language
changes:

- `t("Close")` is the text in the language shown;
- `t("Team {number}", { number })` puts values in by name;
- `t.plural(count, "{count} ruling", "{count} rulings")` takes the form the
  language has for that count;
- `t.rich("see the <page>{game} page</page>.", { game, page: (parts, key) => … })`
  keeps a link inside its sentence, wherever the language puts it. It gives
  the text as a list of pieces, each value a piece of its own, which is how
  the page was put together before. The links above the cards and in the
  footer go through it: a browser draws the line under a link piece by
  piece, and only from the same pieces are they drawn to the pixel as they
  were;
- `t.symbol("Egg")` names a card symbol for those who cannot see it;
- `t.upper(name)` writes in capitals by the language's rules, and
  `t.sentenceEnd` is where it ends a sentence;
- `t.list(["a", "b", "c"])` writes words as a list, by the browser's own
  rule for the language (`Intl.ListFormat`). English is written by two
  texts of the lookup, `{list}, {next}` and `{list} and {last}`, as the
  site wrote it before ("a, b and c"; the browser's English puts a comma
  before "and"). A language the browser has no rule for is written by the
  same two texts and can translate them;
- a note after a bar tells two texts apart that read the same in English
  and are not the same thing. On Expeditions `t("mechs")` is a kind's name
  in a list, and
  `t.plural(count, "mech|after the number on its chip", "mechs|after the number on its chip")`
  the word after the number on a chip, which a language may say another
  way. The note is part of what the text is looked up by and is never
  shown.

Call the lookup `t` and write a text out in double quotes where it is
looked up. `node scripts/i18n-texts.mjs` reads the texts off the code that
way and lists them; a table of labels is therefore a function of `t`
(`sections(t)` in `src/search/Search.jsx`); the words of each count chip are one
too (`says(t)` in `KINDS`, `src/search/Search.jsx`).

Not through the lookup, on purpose: the page's title, its description and
the preview texts in `public/index.html` (see "Analytics" below); the
site's name for a home screen (`manifest.json` and the tag beside it in
`index.html`); the `<noscript>` line, which is shown only where no script
runs; the names of the games; the latin names, the ranges of points (`1–2`), the names of those who gave a ruling, with the colon before and the date after them; and numbers.

**A language is a file**, `public/i18n/<code>.js`, named in the list
`public/i18n/languages.js`. The browser fetches them with its own
`import()`, and only when an address asks for a language other than
English, so the English site loads nothing more. A file looks like this:

```js
// public/i18n/languages.js
export default [{ code: "de", rulings: true }];

// public/i18n/de.js
export default {
  language: "de", // for <html lang>
  // dir: "rtl",        for a language written from right to left
  // sentenceEnd: "。", where a sentence does not end with "."
  texts: { Close: "Schließen", "{count} rulings": { one: "…", other: "…" } },
  symbols: { Egg: "Ei" },
  cards: { 17: { name: "…", ability: "…", description: "…" } },
};
```

The rulings are a file of their own, `public/i18n/<code>.rulings.js`
(`export default { "<ruling id>": "…" }`), fetched when rulings are first
shown, if the list says `rulings: true`. A ruling the language has no text
for is shown in English.

**Card texts** are laid over the English cards by the card's id
(`src/search/catalogue.js`): `name`, `ability` and `description`, and for the three fish of the ocean mat `keywords`, the extra words the search finds them by (in English "forage fish forager ocean mat"). Nothing else of a card can be
changed by a language. The text search and the name suggestions are built
from the texts shown, so a search finds what is on screen. Names are sorted by the language's rules.

**Where English was read as a pattern**, the pattern is now the language's:

- The text of an ability is whatever stands between its icons, in any script (`src/card/abilityText.mjs`). The pattern used to name the letters of English.
- The second box of an "if activated" ability starts at the language's own words for `also, if`, which is a text of the lookup: a language's cards must say it in the same words (`getAbility()` in `src/card/Card.jsx`).
- A search that finds nothing offers the closest names also for a text in a
  script without capitals (`src/suggest/suggest.mjs`).
- The count chips beside the search field (`src/kinds/`) put their
  sentences together the English way: the plural by the count being one, a
  list joined with ", " and " and ", and a tooltip's first letter made
  small to stand after a colon. Each sentence is now one text of the
  lookup, whole: a chip's name for a screen reader, its tooltip, the line
  under the chips, the two notes for an empty list and their button. A
  count takes the form the language has for it, and a list is written by
  `t.list`. A chip's own words come through the lookup too: `says(t)` of
  each kind in `KINDS` (`src/search/Search.jsx`) gives them, and
  `test/i18n.test.mjs` holds them against `one`, `many` and `tip`, which
  say the same in English.

**The address.** `lang` is a parameter of the view (`src/search/filters.mjs`), read
and written by one rule, the same on every card search:

- an address that names a language is shown in it;
- an address with a search text and no language is English: such links were
  shared from an English site and look for English words;
- an address with neither is in the visitor's own language, which is English
  until a visitor can choose one;
- `lang` is written only where the address would be read as another
  language without it, so a search in German is `?find=…&lang=de` and the
  English site's addresses stay as they are.

A language the site does not have is shown in English and taken out of the
address.

**Analytics.** Google's tag must learn nothing of the language. It can learn
of a page in seven ways. Five are the ways of the address (`CLAUDE.md`,
"View in the address"), and their guards cover `lang` because it is a
parameter of the view. The other two:

- the address of a clicked link, which the tag reports for a link to another
  site when "Outbound clicks" is on: no link on the page holds the language.
  A control that needs the language in an address has to be a button that
  builds the address when it is pressed;
- the page's title, which goes with every page view: it is the same in every
  language. Nothing sets `document.title`, and the title, the description
  and the preview texts are not texts of the lookup.

**Tests.** `test/i18n.test.mjs` checks the lookup, the rules of the
address, that every text handed to the lookup is written out, and the
places above; it is the same file in wyrmsearch, finsearch and expeditions
and pins the shared files (`src/i18n/`, `scripts/i18n-texts.mjs`,
`e2e/made-up-language.mjs`) by checksum. `e2e/i18n.spec.mjs` runs the
site in a made-up language that lives in the tests only (English in wide
letters, with its own full stop): every text on the page has to be in it,
the title has to stay, the address has to follow the rules, and a stand-in
for Google's tag that reports all it can see must hear nothing of the
language. The count chips are tried on a first visit, with the question
about analytics still on the page, at 1280x800, 1000x800 and 390x844: what
each chip says to a screen reader and in its tooltip, the line under them,
both notes for an empty list and the buttons have to be in the made-up
language, word for word, and each chip and button is hit at its middle.

**Not here yet:** a control to pick a language, a remembered choice, the
browser's language on a first visit, a mark on a text that is still English,
and the layout for a language written from right to left (`dir` is set on
`<html>`, nothing more). The line that names a ruling's source is put
together in `src/rulings/RulingItem.jsx` as it was (`Source`, a colon, the
name, the date), with only the label looked up, so that the line under the
link is drawn to the pixel as before; a language that writes another colon
needs it as one text, `Source: {author}`. The count on a chip of the panel
is put in brackets by the code as well (`Sunlight (12)` in
`src/search/Search.jsx`); a language that writes other brackets, or the
count first, needs the label and the count as one text.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)

## Footer and sister sites

A short row of links above the cards and the footer after the last card link
the other card searches. The footer also says that this is not an official
Stonemaier Games app, in the words of Wingsearch's footer; nothing above the
cards says it (`e2e/footer.spec.mjs` checks both).
`src/footer/sites.json` lists the four card searches (Wingspan, Wyrmspan,
Finspan, Expeditions) with their addresses. The same file is in the
wyrmsearch, finsearch and expeditions repos, and `test/footer.test.mjs`, also
the same in all three, pins the whole list (`npm run test:data`). To change
an address, change `sites.json` and the list in `test/footer.test.mjs` in all
three repos.

## Licence and credits

The source code of this site is released under the [MIT licence](LICENSE).

Finspan, its card text, card names, icons and artwork belong to Stonemaier Games and are not covered by the MIT licence. In this repository that means the card data (`src/assets/cards.json` and `scripts/cards.xlsx`), the images in `src/assets/`, and the icons and link-preview image in `public/`, which `scripts/make-icons.mjs` makes from those images and from a screenshot of the site. This is an unofficial fan project. Stonemaier Games publishes its fan-content rules on its [Wingspan Fan Creations page](https://stonemaiergames.com/games/wingspan/wingspan-fan-creations/). This is not an official Stonemaier product.

The rulings shown on the cards (`src/assets/rulings.json`) are short summaries of Stonemaier Games' answers, drafted with a language model for this site, with links to the original comments. The copies of those pages in `scripts/rulings/stonemaier-comments.json` and `scripts/rulings/stonemaier-faq.json`, and the quotes from them in `scripts/rulings/rulings.json`, are © Stonemaier Games and the individual commenters and are not covered by the MIT licence. `scripts/rulings/README.md` says where they come from.

The font files in `src/assets/fonts/` are third-party fonts under the SIL Open Font License 1.1, not the MIT licence: [Barlow Condensed](https://github.com/jpt/barlow) by Jeremy Tribby, [Caveat](https://github.com/googlefonts/caveat) by Impallari Type and [Rosario](https://github.com/Omnibus-Type/Rosario) by Omnibus-Type. `src/assets/fonts/README.md` lists each file with its licence text and how it was made.

Credits:

- Built with React, MUI, Emotion and react-infinite-scroll-component (MIT licence) and FlexSearch (Apache License 2.0). Each library keeps its own licence.
- Started from [Create React App](https://github.com/facebook/create-react-app) (MIT licence).
