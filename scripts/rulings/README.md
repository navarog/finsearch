# Official rulings

Stonemaier answers Finspan rules questions in the comments under its game
pages. This folder turns those answers into short rulings shown on the cards
they are about.

## Files

| file | what it is |
|---|---|
| `fetch_stonemaier.py` | Reads the comment threads through the site's public WordPress API, and the rules-question boxes of the FAQ page and the Sharks & Reefs page. Incremental; about one request a second. |
| `stonemaier-comments.json` | Every comment from the Finspan pages: link, date, author, role, text. |
| `stonemaier-faq.json` | The publisher's own Q&A from the two pages. |
| `rulings.json` | The rulings: short summaries of the answers in the two files above, drafted with a language model (see "How the texts were written"). This is the file to edit. |
| `build.mjs` | Writes `src/assets/rulings.json` (what the app shows) and `pending.json`. |
| `pending.json` | Rulings not rated high, each with the reason it waits. Generated. |
| `review.mjs` | Writes a one-page HTML review of every ruling with its quotes. |

## Where the text comes from

`stonemaier-comments.json` and `stonemaier-faq.json` are copies of public
pages on stonemaiergames.com, read on 2026-12-03:

- https://stonemaiergames.com/games/finspan/rules-faq/ (the FAQ text and 201 comments)
- https://stonemaiergames.com/games/finspan/sharks-reefs-expansion/ (the FAQ text and 74 comments)
- https://stonemaiergames.com/games/finspan/ (431 comments)

The rulebooks are not copied here. The pages list no errata for Finspan as of
2026-12-03.

The text is © Stonemaier Games and the individual commenters. It is not
openly licensed. It is kept here only as the cited source for the rulings, so
each ruling can be checked against the words it rests on; every ruling links
back to the original comment. The rulings themselves are short summaries
made for this site; the next section says how.

The app reads only `src/assets/rulings.json`. Nothing here runs during the
site build.

## How the texts were written

The rulings' texts were drafted with a language model from the publisher's
answers, in December 2026. Each was then read against the answer it links to
in a second, separate reading by a model. Not all of them have been read by
a person. Each quote in `rulings.json` is in the comment or FAQ entry it
cites, and a ruling that is shown cites the publisher's own comments and
FAQ only; the data test checks both.

The site says so beside every ruling it shows: a small ⓘ opens a note that
the text is a summary of the publisher's answer, drafted with a language
model, and that the answer itself is at the source, with the ruling's source
links in the note (`src/rulings/RulingItem.jsx`; the words are in
`src/rulings/note.mjs`).

## Who can make a ruling

Anyone can type any name into a WordPress comment form, so a comment's role
comes from the site account, not the name:

- `publisher`: Jamey Stegmaier's account (user 1, 243 comments on the
  Finspan pages as of 2026-12-03). Joe Aubrey's account (user 9) is also
  listed, as on the other Stonemaier games, but has no Finspan comments.
- `publisher-guest`: the name "Jamey Stegmaier" posted without the account
  (42 comments). They read like him, but cannot be told apart from anyone
  else using the name, so they never make a high ruling on their own.
- `automa`: David Studley, who designs the solo mode (6 comments). Not
  used for card rulings.
- `staff-unconfirmed`: other signed-in accounts (1 comment).
- `player`: everyone else (414 comments).

## Rules for writing a ruling

- Only a publisher statement makes a ruling. A player's answer, or a hedged
  publisher reply ("I think", "if I recall", "I'd have to check"), does not.
- Stay close to the publisher's words, in one or two sentences. Quote the
  words the ruling rests on in `quote`; the data test checks each quote is in
  the cited comment.
- A ruling may name several cards when they have the same printed wording;
  say so in `note`.
- When it is unclear whether an answer applies to a card, or two publisher
  answers disagree, rate it `medium` or `low` with a `reason`. It then waits
  in `pending.json` and is not shown.
- Rulings not about one card have `scope: "general"`. They are kept but not
  shown in the app yet.
- The three forage fish printed on the ocean mat (Catalina Goby, Showy
  Bristlemouth, Glasshead Grenadier) are entries in `cards.json` (ids
  216-218) without card numbers. A ruling about the forage fish names all
  three; their ids start with `m-` to mark rulings about the mat.
- Answers that were read and left out on purpose go in `notUsed`, with why.
- A new ruling is marked the same way as the others: the app puts the same
  note beside every ruling it shows, so there is nothing to add for it. The
  note says the text was drafted with a language model. If a text is written
  another way, change the note's words (`src/rulings/note.mjs`) in the same
  change, so that the note stays true of every text shown.

## Refreshing

```
python3 scripts/rulings/fetch_stonemaier.py      # new comments and the FAQ boxes
python3 scripts/rulings/fetch_stonemaier.py --stats
# read the new threads, edit rulings.json
node scripts/rulings/build.mjs
npm run test:data
node scripts/rulings/review.mjs /tmp/rulings-review.html
```
