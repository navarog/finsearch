// What e2e/kept-in-browser.spec.mjs needs to know of this site. The spec is
// the same in wyrmsearch, finsearch and expeditions; this file is each
// site's own.
export default {
  // A word that many entries hold, for a search.
  word: "shark",
  // Searches that narrow the list to one entry or to a few: a fish by its
  // name, the anglerfish by theirs.
  finds: ["Tomato Clownfish", "Anglerfish"],
  // The count chips that show one deck alone, by their place in the row:
  // the starter cards, the forage fish of the ocean mat.
  kindsAlone: [1, 2],
  // Links that name the search text `q` have been shared: such a link opens
  // its search, and the address then says `find`.
  oldLinks: true,
  // What hangs on a card and opens on a press: a card's rulings, with the
  // note of the first one.
  opens: [{ name: "a card's rulings", button: ".rulings-badge", opened: ".rulings-list", then: ".ruling-note-mark" }],
};
