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

`test/stylesheets.test.mjs` passes every stylesheet under `src/` through the
CSS minimizer of the production build and fails on a rule it cannot read, so
that `npm run build` goes on ending with "Compiled successfully".

**Browser smoke tests** (`e2e/`, Playwright) against the production build,
served locally under `/finsearch/`, at 1280×800 and 390×844:

```sh
npx playwright install chromium   # once; on a fresh Linux machine add --with-deps
npm run build
npm run test:e2e
```

They block Google Analytics, so a test run never sends a hit, and fail on
console errors or broken requests for the site's own files. Every request to
a host that is not the site's own is stopped before it leaves the browser,
the counter's too (see "Counting visits"): no test ever reaches the real
count address.

`e2e/consent.spec.mjs` checks the analytics question: no request to Google
before an answer or after "Decline", the tag after "Accept", the answer kept
after a reload, the footer link that asks again, the keyboard, and that the
banner covers neither the search box nor the first row of cards. It runs a
second time with the build shown as the published site, where every visit is
counted without cookies and the question asks about Google Analytics by
name: there each page load sends
the counter's stand-in the same requests whatever the answer, and in both runs
the browser keeps no cookie of any host and no name in any storage but the
one the answer is kept under.
`e2e/consent-one-line.spec.mjs` holds the question to its size and its
words on a first visit: one line and two buttons of one size, each at least
44px high, and no other element with words; a box at most 72px high at
1280x800, with the three in one row, at most 120px high at 390x844, and
with nothing cut off at 320x568; in every language the site ships nothing
cut off on a phone, in a box at most 150px high; a word too long for its
button broken inside the button, with the box no wider than the window; and
the counter's name nowhere in it. It also holds the footer's line about the count, with its
link to "What is counted" below, where visits are counted, and tries that
link at its own middle while the question is still on the page. On a phone
that line can take two rows (it does at 320px wide, and at 390px in some
languages): the spec holds it to one row or two at 390 and 320px wide in
every language the site ships, with the link in one piece.
`src/consent/` and those two specs are the same in the three React repos;
`test/consent.test.mjs` pins them, like the footer's list of sites.
`test/consent-words.test.mjs` holds the three sentences of "What is counted"
below, the question's one line and the footer's link to that part, and that
no document, the comment over the count lines of `public/index.html` or the
tests' settings still says that the question or the page tells what is
counted. The sentence about Google Analytics is held to what
Google's tag sends by itself. It describes the tag as Google served
it on 4 Dec 2026 at 09:34 UTC, with "Enhanced measurement" switched off in
the Analytics property: a page view on each page load and the time spent on
the page when it is left, each with the address without the search and the
filters (the next paragraph says why). If a module of Enhanced measurement
is switched on again the tag sends more (scrolling and clicks on links to
other hosts, when the modules were on that morning), and the sentence has to
be measured and written again. The test fails if the sentence promises that
nothing else is collected, or that nothing is sent after "Decline": a later
"Decline" from the footer does not stop a hit the tag already holds.

`test/count.test.mjs` and `e2e/count.spec.mjs` check the count without
cookies ("Counting visits" below). The data test runs the sender with
stand-ins for the browser: the request for the visit, letter for
letter; the host alone of the page a visitor came from; nothing on a local
build, on a copy under another host name, inside a frame or without a count
address; and that the count address stands in one place. The browser test
shows the build as the published site. The published address is answered
from the build folder and the counter by a stand-in inside the test, so
neither is ever asked. It holds that nothing of the page's address, its
title or the referring page but its host is in a request, that a request
carries no cookie and no referrer header and that no cookie of the answer is
kept, that using the page sends nothing more, that a counter which fails
changes nothing for the visitor, that a hidden page waits and a frame sends
nothing, and that the footer says that visits are counted exactly where a
count is sent, while the question says nothing of that count. Each of these
has a control beside it that makes the stand-in speak.
`src/count/count.mjs` and that spec are the same in the three React repos
and pinned by `test/consent.test.mjs`; `e2e/count.site.mjs` holds what
differs between them.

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

`e2e/search-label.spec.mjs` checks that the label of the empty search field
is whole, in English and in every language the site ships, from 320 px wide
to a desk: under 390 px the field has the first line of the panel's header
to itself and the chips stand under it (`src/search/Search.scss`), where
beside the chips it was shorter than its label, which then ended in "…".
`e2e/search-label.spec.mjs`, `src/footer/Footer.jsx` and `src/footer/Footer.css`
are the same in the three React repos; `test/shared-files.test.mjs` pins their
checksums.

`test/ruling-note.test.mjs`, `src/rulings/RulingItem.test.js` and
`e2e/ruling-note.spec.mjs` check the note beside each ruling. A small ⓘ at
a ruling's top right corner shows, when the pointer rests on it, when the
keyboard reaches it or when it is pressed, that the text is a summary of
the publisher's answer, drafted with a language model, and that the answer
itself is at the source, with the ruling's source links in the note as
well. On a touch screen and on a window narrower than 700 px the note
stands in the list, between the ruling's text and its links; on a wide
window with a mouse it floats under the ruling, or above it. The data test
covers the rule for when a note is shown (`src/note/note.mjs`, one rule for
every note of the site), the ruling note's words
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
data test pins them. What opens and closes a note, and where its box goes
(`src/note/`), is one part for every note of the site, the note about a
card's translation among them (see "Languages"); it is the same in the
three React repos, and `test/i18n.test.mjs` pins it.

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

`e2e/all-players.spec.mjs` checks every card whose ability has the symbol for
"all players", in English and in every language the site ships: no line and
no other symbol of the ability lies under that symbol, which stands at the
foot of the ability's column, and none lies on the card's name.

`e2e/ability-under-name.spec.mjs` checks every entry, in English and in every
language the site ships: no line and no symbol of an ability lies on the
card's name, its latin name or a tag behind the name, and none is outside its
box or the card, also when a tag's picture comes after everything else. Both
checks read the cards with `e2e/standing.mjs`.

`e2e/long-name.spec.mjs` checks every entry's name, in English and in every
language the site ships: no name sets the latin name further down onto the
fish's picture than an English name of two lines does, no line of a name
reaches out of the name's place, and the tags stand behind its first line.
It reads the cards with `e2e/standing.mjs` as well.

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

## What is counted

The footer's link "What is counted" leads here. Two things count visits,
and they are kept apart; "Counting visits" below has every detail.

**A count without cookies**, at GoatCounter, for every visit to the
published site, whatever the answer to the question below:

> Every visit is counted without cookies by GoatCounter: a page view, the
> site you came from, your country. That count stores nothing in your
> browser.

Page views are counted only while they are switched on for the site
("Counting visits" below says where). While they are off, the sentence is:

> Every visit is counted without cookies by GoatCounter, with the site you
> came from and your country. That count stores nothing in your browser.

**Google Analytics**, only after "Accept". The page asks once, in one line
with two buttons: "May Google Analytics count your visit?" Before an answer
nothing is asked of Google.

> If you accept, Google Analytics counts visits and page views, with each
> page's address and the time you spend on it. After you decline, nothing
> you do is sent to Google Analytics. The site works the same either way.

The answer is kept in this browser, not in a cookie, and is asked again
after 180 days. "Analytics choice" in the footer asks again at any time.

That sentence names what Google's tag was measured to send after "Accept",
which is not what this site's code hands to it. It was measured with the tag
as Google served it on 4 Dec 2026 at 09:34 UTC, with "Enhanced measurement"
switched off in the Analytics property: a page view on each page load and,
when the page is left, the time spent on it, each with the address without
the search and the filters. If a module of Enhanced measurement is switched
on again the tag sends more, and the sentence has to be measured and written
again. It does not say that nothing else is collected: every hit carries
more than it lists (a visitor id from a cookie, the language, the screen
size, the browser and the system, where the visitor came from). It speaks
of what is done after a "Decline", because the question is also asked from
the footer, after an earlier yes: the tag holds the page view of a page
loaded later in a visit for about five seconds before it sends it, and a
"Decline" does not stop a hit the tag already holds.
`test/consent-words.test.mjs` holds the three sentences.

## Counting visits

Two things count visits, and they are kept apart.

**Google Analytics** counts only visitors who accept the question on the
page. Before an answer and after "Decline" nothing is asked of Google.

**A count without cookies** runs for every visitor of the published site,
whatever the answer. It is kept at GoatCounter, an open-source counter, in an
account of the site's owner. `src/count/count.mjs` is the whole of it; no
script of the counter's is loaded.

What the site sends, once for each page load, when the page is first seen:
two requests, the visit and the page view.

| | |
|---|---|
| The visit, to | `https://navarog-finsearch.goatcounter.com/count`, as a `POST` without a body |
| `p=/` | that the site was opened; the same fixed word for every visitor |
| `r=<host>` | only for a visitor who came from another site: that site's host and nothing after it (`https://boardgamegeek.com`). A sister card search is named by its address without its view |
| `b=153` | only from an automated browser, which says that it is one; the counter does not count it |
| The page view, to | `https://navarog.goatcounter.com/count`, a counter that the card searches share, as a `POST` without a body and without `r` |
| `p=finsearch-view-list` | that the list of cards was opened; the same fixed words for every visitor, with the site's name in front because the counter is shared |
| `e=true` | the counter's mark of an event |
| `b=153` | only from an automated browser, as with the visit |

Never sent: the page's address, the search, the filters, the fragment, the
page's title, the screen size, and anything about what a visitor does on the
page. Each request is made so that the browser sends no cookie with it, keeps
none from the answer, and names no referring page in its headers. The count
sets no cookie and writes nothing to any storage of the browser.

What a browser adds to any request by itself, and no site can take away: the
internet address it connects from, its name and language (`User-Agent`,
`Accept-Language`, and in Chrome and its relatives the short `sec-ch-ua`
lines that name the browser and the system), and the host of the site the
request was made from (`Origin`, which holds no path). The counter makes the
country from the internet address, and tells one visit from the next by the
address and the browser's name. What it keeps of these is set in the
counter's own settings, not in this repository.

**Only the published site counts.** The sender sends nothing unless the page
is at `navarog.github.io`, and nothing inside a frame. A local build, a
preview and a copy of this repository published elsewhere count nothing.

**The count address is one line** of `public/index.html`:
`<meta name="count-visits" content="…" />`. Without that line nothing is
counted, and nothing else has to change: the tests pass with it and
without it.

**Page views are counted too.** The line under it,
`<meta name="count-views" content="https://navarog.goatcounter.com/count" />`,
holds the address of a second counter, one that keeps no sessions and is
shared by the card searches. So every page load also sends
`p=finsearch-view-list&e=true` there. The name begins with the site's own
because the counter is shared. Emptying the line (`content=""`) switches
page views off: nothing is sent for one, and the tests pass either way.
The page says the same with page views and without ("What the page says"
below).

**What the page says** follows what is sent, and nothing else
(`counting()` and `countLine()` in `src/count/count.mjs`). Where a count is
sent, the footer says so in one short line, "Visits are counted with
GoatCounter, no cookies.", with a link to "What is counted" above, and the
question on the page asks about Google Analytics by name: "May Google
Analytics count your visit?" The question is that one line and its two
buttons, and says nothing of the count without cookies. Where nothing is
counted (a local build, a copy on another host, a page without the line
above) the question asks as it did before there was such a count, "May we
count your visit?", and the footer has no such line and no link. So a build
never says that visits are counted while none is, or the reverse. The
footer's line is the same with page views and without; "What is counted"
has the sentence for each.

## Languages

The site is in English and can be shown in fourteen more languages:

| Language | In English | Code | State | Card texts left in English | Fish names from Wikidata |
| --- | --- | --- | --- | --- | --- |
| čeština | Czech | `cs` | shipped | 0 of 284 | 63 |
| dansk | Danish | `da` | shipped | 0 of 284 | 23 |
| Deutsch | German | `de` | listed | 8 of 284 | 101 |
| español | Spanish | `es` | shipped | 0 of 284 | 3 |
| suomi | Finnish | `fi` | listed | 20 of 284 | 97 |
| français | French | `fr` | shipped | 0 of 284 | 48 |
| magyar | Hungarian | `hu` | shipped | 0 of 284 | 65 |
| italiano | Italian | `it` | shipped | 0 of 284 | 0 |
| Nederlands | Dutch | `nl` | shipped | 0 of 284 | 90 |
| polski | Polish | `pl` | shipped | 0 of 284 | 71 |
| português (Brasil) | Brazilian Portuguese | `pt-br` | shipped | 0 of 284 | 0 |
| português europeu | European Portuguese | `pt-pt` | shipped | 0 of 284 | 38 |
| srpski | Serbian | `sr` | shipped | 0 of 284 | 1 |
| svenska | Swedish | `sv` | shipped | 0 of 284 | 92 |

**Each is a machine translation that no person has read.** A script checked
every text and a language model read it. The game's terms in each language
are a model's proposal, not the publisher's, and no text of a printed
edition is in any file. A text may be wrong; when in doubt, the English text
counts.

**A fish's name is never a machine's.** Where Wikidata has the species'
usual name in the language, the file gives it, with the credit
`c: { name: "Wikidata" }`, and the card's note says of the name "the
species' usual name in this language, from Wikidata". Every other fish keeps
its English name, unmarked. The last column of the table counts the fish
with such a name. The latin name is the same in every language.

**Serbian is written in Latin letters.** Its file says
`language: "sr-Latn"`, while its code, and so the file's name, stay `sr`.
The page hands that tag to the browser's own rules, which then write in
Latin letters too: a list of words is joined by "i", where the tag `sr`
alone gives the Cyrillic "и". The language's name in the picker and the
first visit's line are marked with the entry's code (`lang="sr"`); the
page, once Serbian is shown, with the file's tag (`lang="sr-Latn"`).

**The two states.** A language is `shipped` while its file leaves at most 2
in 100 of the card texts in English, and `listed` over that. The count is of
the card texts that have a word, each English text once however many cards
have it. A name is not counted, and neither is a text of symbols only. A
shipped language is in the picker and is offered in one line to a browser
that asks for it. A listed one is in the picker with the tag "partly
translated" and is neither shown nor offered. German and Finnish are listed:
their files leave 8 and 20 of the 284 card texts in English, most of them
abilities whose translation did not fit the narrow second box of an "if
activated" ability. `test/language-files.test.mjs` counts each file, and
holds the list and the table above against the count.

**What a visitor sees.** Every visitor, one who reads English too, sees the
picker's button at the far end of the row under the search panel. Each load
asks for two things more than the English-only site did: the list
(`i18n/languages.js`) and the small part of the site's script that fetches
it. No language's file is asked for until its language is shown. No language
is shown by itself: a browser that asks for a shipped language gets the
English page with one line that offers the language, in the language's own
words, and one button. A press on it, a pick in the picker or an address
that names the language (`?lang=fr`) shows the page in it. Three sentences
of the interface stay English in every language: that the site is not an
official app, whose the game is, and the line under the rulings, which says
whose words they rest on. One more is English for now, the footer's sentence
on what is kept for a language (see "What is kept"): it was written after
the files were made, and no file has it yet (`NOT_YET` in
`test/language-files.test.mjs`). A card text that a file lacks is shown in English,
as the English page draws it and with no mark to see (see "A text left in
English").

**The files are made outside this repository**, by the tools that
translate, each with its entry of the list, and are not edited by hand: a
file is replaced whole, and so is the list. A correction comes through the
form (see "A better translation"), not as an edit of a file here.
`test/language-files.sha256` holds the SHA-256 of every file under
`public/i18n/`, and `test/language-sums.test.mjs` fails on a file that was
changed, is gone or is not in that list, with a message that says where a
correction goes. After the files were made again, a maintainer runs
`node scripts/language-sums.mjs`, which writes the list anew (with `--check`
it only compares), and commits the list with the files.

One change was made to the files in this repository, on 10 Dec 2026, when
the question about analytics became one line. Each file got three texts of
the interface: the question's line, which is the file's earlier line
without its word for "too"; the footer's line about the count; and the
words of the link after it. The last two are a machine's translation that
no person has read, like the rest of the file. Each file lost the four
texts that the page no longer shows. The next time the files are made they
are replaced whole, as always, so what they are made from needs the same
change by then, the three texts in and the four out:
`test/language-files.test.mjs` fails on a file with a text the site no
longer asks for, and on one without a text it asks for.

The rest of this section says how it works: the lookup, the files, the
picker, what is kept, a first visit, the note on a card that says which of
its texts are not the printed edition's, and the address.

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
`import()`: the list on every load, and a language's file only when the
page is shown in that language. A file looks like this:

```js
// public/i18n/languages.js
export default [
  {
    code: "de",
    name: "Deutsch", // in the language itself
    english: "German",
    rulings: true, // it has a rulings file
    state: "shipped", // "listed" for a language that is only partly there
    edition: "…", // the printed edition its texts are from, where there is one
    // read: "…",  who read a sample of it and when, where somebody has
    // offer: "…", the sentence that offers it on a first visit, in the language
    // dir: "rtl", for a language written from right to left
  },
];

// public/i18n/de.js
export default {
  language: "de", // for <html lang>
  // dir: "rtl",        for a language written from right to left
  // sentenceEnd: "。", where a sentence does not end with "."
  texts: { Close: "Schließen", "{count} rulings": { one: "…", other: "…" } },
  symbols: { Egg: "Ei" },
  cards: { 17: { name: "…", ability: "…", description: "…", m: ["description"] } },
  // machine: true,     the interface's texts are a machine's translation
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

**Adding a language** takes its file (and its rulings file) in
`public/i18n/` and its entry in `public/i18n/languages.js`, as they were
made together, and its line in `e2e/languages.site.mjs`, which says what the
site ships: each language's code, its state and whether it has a rulings
file. The list and that file are written by one script from the entries, not
typed. `test/languages.test.mjs` holds the list against that file, and the
folder against the list: a file for each language, a rulings file where the
entry says so, and no other.

The page says that the site has languages with the line
`<meta name="site-languages" content="on" />` in `public/index.html`. That
line is the switch. Without it the site is English to everybody but an
address that names a language of the list: the list is not asked for
otherwise, no picker is drawn, the browser's languages are not looked at,
and nothing is kept or read for a language (`MORE` in
`src/i18n/visitor.js`).

**The picker** (`src/i18n/LanguagePicker.jsx`) is a button at the far end
of the row under the search panel, also where that row wraps: a globe and
the language's own name, or its code on a window under 700px. Its panel has a search field, "Your
languages" (the one in use, the browser's languages that the site has, and
English, always) and then every language by its own name, with the English
name beside it: in two columns that are read across on a wide window, as a
sheet at the foot of a narrow one, and of one under 560px high. The panel
hangs under the button. Where the window has less than 320px under the
button and more above it, as on a first visit, when the line and the
question push the button down, it stands above the button; and where the
window's edge is in its way it is moved sideways. So it is inside the
window wherever the button stands. There are no flags. A language whose
`state` is `"listed"` carries the tag "partly translated". The arrow keys go
through the rows, Enter picks, and Escape closes the panel and hands the
keyboard back to the button. A row is a `<button>`, not a link: a link would
hold the language in its address (see "Analytics").

**What is kept** is a visitor's choice of a language and nothing else: its
code, in `localStorage` under `finsearch.language`, beside the answer to the
question about analytics (`finsearch.analytics-choice`) and under that
question's rule. Nothing is written, and nothing written is read, until the
question has an answer; either answer will do. A choice is a pick in the
picker or a press on a button of the first visit's line, and "English" is a
choice like any other. A pick made before the answer is held in the address
(`?lang=…`), so it lasts through a reload, and is kept when the answer
comes; the address then goes plain again. A language the site showed by
itself is not a choice and is not kept, and neither is one that a link
names. No cookie is written (`src/i18n/visitor.js`).

The footer says it to the visitor in one sentence, after the notice and
before the link to the settings, on a site whose page says that it has
languages: "A language you choose is kept nowhere but in this browser, and
the site sends it to no one else. Clearing this site's data in the browser
removes what was kept." It holds in each case above: with the one name in
`localStorage`, with the pick in the address before an answer, and in a
browser that refuses to keep anything, where a choice lasts for the page
view. The site has no code that takes the name out again; the browser's own
clearing of the site's data does. Two things the sentence does not speak of:
the page asks the site's own host for the files of the language it shows, as
it asks for every other part of the page, and "Suggest a better translation"
opens GitHub's form with the language in its address, at the visitor's own
press. A change of what is kept or sent for a language is a change of this
sentence, and the reverse; `e2e/footer.spec.mjs` holds its place and each of
its three statements.

**A first visit.** Without a choice the site looks at the browser's
languages (`navigator.languages`), in the browser's order
(`src/i18n/languages.mjs`). A language that a printed edition or a reader
stands behind (`edition` or `read` in the list) is shown by itself, with one
line under the search panel, in that language: "Shown in Deutsch, the
language of your browser.", with the buttons "English" and "Keep Deutsch".
Any other shipped language is offered in one line while the page stays
English, in the language's own words where the list has the sentence
(`offer`), with one button. No language of this site has an `edition` or a
`read`, so each shipped one is offered and none is shown by itself. A
language that is only listed is neither shown nor offered. The line goes
when a choice is made. A browser that asks for
English sees none, and neither does an address that names a language
(`src/i18n/FirstVisit.jsx`).

**Where a text came from.** A language's file says of each card text where
it came from, beside the text: `m: ["ability"]` lists the texts a machine
translated, and `c: { name: "Wikidata" }` credits a text to somebody:
`"Wikidata"` for a species' usual name, any other credit for players' own
wording. A text with neither is the printed edition's. The texts are
a card's `name`, `ability` and `description` (the note calls them "Name", "Ability" and "Card text"; the `keywords` are never shown, so the note never names them). `machine: true` at the top of the file says that the interface's
texts are a machine's.

In the languages of this site every ability, description and keyword a file
gives is a machine's and is named in the card's `m`, and a name is given
only with the credit `c: { name: "Wikidata" }`; no other text has a credit.
So every card with a text in the language has the ⓘ, and no box says that
the other texts are from the printed edition
(`test/language-files.test.mjs`).

A card with at least one text that is not the printed edition's gets one ⓘ
(`src/i18n/TranslationNote.jsx`), in a strip of room under the card, at its
right end: nothing is drawn inside the card's frame, and a card that is
printed throughout has no mark. Its box has a row for each such text (what
the text is called, what it is, and a button for a better translation), then
one sentence: "A machine translated the texts named here, not the publisher.
They may be wrong. When in doubt, the English text counts." where a machine
translated at least one of them, and "The texts named here are not the
publisher's. They may be wrong. When in doubt, the English text counts."
where none is a machine's (a name from Wikidata, players' wording). Then
"The other texts on this card are from the printed edition." where the card
has some.
While the box is open the texts it names are tinted on the card, and "Show
the English text" puts those texts, and no others, into English, marked
`lang="en"`. The box floats beside its card: under it, above it where there
is no room below, else at its right or its left. On a window with room on no
side it lies over a part of its own card.

**A text left in English.** A text of a card that the language's file does
not carry is the English one. The page draws it as the English page does and
says on its element that it is English, with `lang="en"` and `dir="ltr"`: a
screen reader reads it as English, and a language written from right to left
does not turn it. On this site that is an ability or a description. An "if
activated" ability then stands under the English heading, in the two boxes
English cuts it into, with its symbols named in English; under the
language's heading it stood in one box, which was too tall for some cards.
The catalogue tells it once, when it lays the language over the English card
(`leftInEnglish` in `src/i18n/provenance.mjs`), and `textMarks` and
`lookupFor` hand it to the card. Such a text has no note and no mark of one:
the note names translations, and this is none. Three things are as they
were: a text of symbols only, which is no language's and stands under the
language's heading; a fish's English name (`NAMES` in
`src/search/catalogue.js`), whose element holds the fish's symbols too, named
in the language shown; and every element of the English page.
`test/translation-note.test.mjs` holds the rule, and `e2e/i18n.spec.mjs`
draws an ability with and without the language's text.

A translated ruling says so in the note it already had ("Translated from the
English ruling. The English text is the official one."), with one button for
a better translation, and has "English original" under it, which shows the
English text.

In a language that has machine translation the footer says the rule in one
sentence, "Card names and texts come from the printed edition where one
exists. Everything else is machine translation, marked ⓘ on the card.", with
the ⓘ drawn as the icon the cards carry, and a button that opens the form
with the language alone.

Every note of the site opens, closes and is read the same way (`src/note/`):
a look while the pointer rests on the ⓘ or the keyboard is on it, a press to
keep it open, Escape or a press elsewhere to shut it, one note at a time.

**A better translation.** "Suggest a better translation"
(`src/i18n/Correction.jsx`) is a `<button>`. A press puts together the
address of the repository's form (`.github/ISSUE_TEMPLATE/translation.yml`)
with what the visitor was looking at filled in: the language, the card's id,
the text's key in the language's file, and the text as it is shown, which is
left out when the address would reach 2,000 characters
(`src/i18n/correction.mjs`). The form opens in a new tab that gets no handle
on this page; the suggestion, and where it is from, are the visitor's to
write. No element of the page ever holds that address (see "Analytics").

**The address.** `lang` is a parameter of the view (`src/search/filters.mjs`), read
and written by one rule, the same on every card search:

- an address that names a language is shown in it;
- an address with a search text and no language is English: such links were
  shared from an English site and look for English words;
- an address with neither is in the visitor's own language: their choice,
  else the browser's where the site shows it by itself (see "A first
  visit"), else English;
- `lang` is written only where the address would be read as another
  language without it by this visitor, so a search in German is
  `?find=…&lang=de` and the English site's addresses stay as they are. It is
  also written while it is a visitor's pick that cannot be kept yet (see
  "What is kept").

A language the site does not have is shown in English and taken out of the
address.

**Analytics.** Google's tag must learn nothing of the language. It can learn
of a page in seven ways. Five are the ways of the address (`CLAUDE.md`,
"View in the address"), and their guards cover `lang` because it is a
parameter of the view. The other two:

- the address of a clicked link, which the tag reports for a link to another
  site when "Outbound clicks" is on: no link on the page holds the language.
  A control that needs the language in an address has to be a button that
  builds the address when it is pressed: the picker's rows, the buttons of
  the first visit's line and "Suggest a better translation" are such
  buttons;
- the page's title, which goes with every page view: it is the same in every
  language. Nothing sets `document.title`, and the title, the description
  and the preview texts are not texts of the lookup.

The count without cookies (see "Counting visits") learns nothing of the
language either: what it sends is fixed in the code.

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

`test/languages.test.mjs` and `e2e/language-choice.spec.mjs` cover the list,
the picker, the first visit and what is kept: every case of the rule for the
store, with the store read after it; "English, reload, still English" with
the question unanswered, answered afterwards and answered before; the picker
by mouse, keyboard and finger, opened at the widths where its row wraps,
on a low window and with its button low in the window; and a first visit
at 1280x800, 1000x800, 768x1024, 1280x720 and 390x844, with every control
hit at its middle. `test/translation-note.test.mjs`
and `e2e/translation-note.spec.mjs` cover where a text came from, the note
on a card, on a ruling and in the footer, and the form: what the box says,
which texts are tinted and which turn English, that a card with a note
stands where it stood without one, the keyboard, a finger, what a screen
reader is told, and that the button fills the form and no element holds its
address. Both browser files hold Google's tag to learning nothing of the
language, with a stand-in that reports all it is sent, and the first holds
the count without cookies to the same. These tests need every case of a
language (one that is shown by itself, one that is only listed, one with
printed texts, one with players' wording), and the site's own languages are
not all of them, so they run with made-up
languages that live in the tests: `e2e/made-up-language.mjs` answers the
browser's requests for them, and writes the switch line into the page it
serves or takes it out. Nothing of them is in `public/`, and a test of each
kind holds that no made-up language can be reached on the build as it ships.
The four files are the same in wyrmsearch, finsearch and expeditions;
`e2e/translation-note.site.mjs` holds what differs, and
`e2e/languages.site.mjs` what the site ships.

The site's own languages have two files of tests, which are this site's
alone. `test/language-files.test.mjs` holds each language's file and its
rulings file: that it is one default export and says its language, that it
gives the interface only texts the code asks for, that every text it gives a
card is the site's card's and is named in the card's `m` or `c`, that a
rulings file names rulings of the site only, what its entry says, and its
state by the count. It does not judge a wording. `e2e/languages.spec.mjs`
opens the build as it ships: a browser that asks for English gets no line
and asks for no language's file; French goes the whole way on a first visit,
at 1280x800, 1000x800 and 390x844 (the line with the list's sentence, a
press, a card's text, the box under its ⓘ with the row of a name from
Wikidata, a ruling, the footer's sentence, the address that names it);
German, which is listed, goes its own (no line, the tag in the picker, shown
when picked); every other language is offered or picked, shown and read
once.

**Not here yet:** a mark to see on a text that is still English (a text a
language's file lacks says that it is English to a screen reader, and shows
nothing to the eye); and the layout for a language written from right to
left (`dir` is set on `<html>`, and `ltr` on a text that is shown in English,
on purpose or because the file lacks it; nothing more). The line that names a ruling's source is put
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
cards says it (`e2e/footer.spec.mjs` checks both). A link of the row above
the cards stays whole where the row wraps (`.page-bar .site-note a` in
`src/App.scss`): a link broken in two is not what lies at the middle of its
own box, so a press there misses it. The same test file reads every link's
box from 320 px wide to a desk, on a first visit, in English and in the
tests' made-up language.
A link to a sister site in the footer and a link of the footer's last line
stay whole in the same way, each as a box of its own
(`src/footer/Footer.css`); the same test file reads them, under a short list.
`src/footer/sites.json` lists the four card searches (Wingspan, Wyrmspan,
Finspan, Expeditions) with their addresses. The same file is in the
wyrmsearch, finsearch and expeditions repos, and `test/footer.test.mjs`, also
the same in all three, pins the whole list (`npm run test:data`). To change
an address, change `sites.json` and the list in `test/footer.test.mjs` in all
three repos.

## Licence and credits

The source code of this site is released under the [MIT licence](LICENSE).

Finspan, its card text, card names, icons and artwork belong to Stonemaier Games and are not covered by the MIT licence. In this repository that means the card data (`src/assets/cards.json` and `scripts/cards.xlsx`), the images in `src/assets/`, and the icons and link-preview image in `public/`, which `scripts/make-icons.mjs` makes from those images and from a screenshot of the site. It also means the card texts in the language files in `public/i18n/` (cs.js, da.js, de.js, es.js, fi.js, fr.js, hu.js, it.js, nl.js, pl.js, pt-br.js, pt-pt.js, sr.js and sv.js): each of those files holds the site's own interface texts and Stonemaier Games' card texts, both in a machine translation that no person has read, and the wording is a machine's, not Stonemaier Games'. This is an unofficial fan project. Stonemaier Games publishes its fan-content rules on its [Wingspan Fan Creations page](https://stonemaiergames.com/games/wingspan/wingspan-fan-creations/). This is not an official Stonemaier product.

The rulings shown on the cards (`src/assets/rulings.json`) are short summaries of Stonemaier Games' answers, drafted with a language model for this site, with links to the original comments. Beside each language file is its rulings file (`public/i18n/cs.rulings.js` and so on, one for each language), which holds the same summaries in a machine translation that no person has read. The copies of those pages in `scripts/rulings/stonemaier-comments.json` and `scripts/rulings/stonemaier-faq.json`, and the quotes from them in `scripts/rulings/rulings.json`, are © Stonemaier Games and the individual commenters and are not covered by the MIT licence. `scripts/rulings/README.md` says where they come from.

The font files in `src/assets/fonts/` are third-party fonts under the SIL Open Font License 1.1, not the MIT licence: [Barlow Condensed](https://github.com/jpt/barlow) by Jeremy Tribby, [Caveat](https://github.com/googlefonts/caveat) by Impallari Type and [Rosario](https://github.com/Omnibus-Type/Rosario) by Omnibus-Type. `src/assets/fonts/README.md` lists each file with its licence text and how it was made.

Credits:

- A fish's name that a language file marks with the credit "Wikidata" is the species' usual name in that language as [Wikidata](https://www.wikidata.org/) held it on 5 December 2026 (an item's label, its "taxon common name", or the title of its Wikipedia article). Wikidata gives its structured data under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). On the page the card's note says of such a name "the species' usual name in this language, from Wikidata".
- Built with React, MUI, Emotion and react-infinite-scroll-component (MIT licence) and FlexSearch (Apache License 2.0). Each library keeps its own licence.
- Started from [Create React App](https://github.com/facebook/create-react-app) (MIT licence).
