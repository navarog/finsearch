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
out. `src/kinds/` and that spec are the same in the
three React repos and pinned by the data test; `e2e/count-chips.site.mjs`
holds what differs between them.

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

The rulings shown on the cards (`src/assets/rulings.json`) are short summaries of Stonemaier Games' answers, written for this site, with links to the original comments. The copies of those pages in `scripts/rulings/stonemaier-comments.json` and `scripts/rulings/stonemaier-faq.json`, and the quotes from them in `scripts/rulings/rulings.json`, are © Stonemaier Games and the individual commenters and are not covered by the MIT licence. `scripts/rulings/README.md` says where they come from.

The font files in `src/assets/fonts/` are third-party fonts under the SIL Open Font License 1.1, not the MIT licence: [Barlow Condensed](https://github.com/jpt/barlow) by Jeremy Tribby, [Caveat](https://github.com/googlefonts/caveat) by Impallari Type and [Rosario](https://github.com/Omnibus-Type/Rosario) by Omnibus-Type. `src/assets/fonts/README.md` lists each file with its licence text and how it was made.

Credits:

- Built with React, MUI, Emotion and react-infinite-scroll-component (MIT licence) and FlexSearch (Apache License 2.0). Each library keeps its own licence.
- Started from [Create React App](https://github.com/facebook/create-react-app) (MIT licence).
