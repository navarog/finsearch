// What this site ships of languages: whether its page says that it has
// languages besides English (the line `<meta name="site-languages"
// content="on" />` in public/index.html), and for each language of
// public/i18n/languages.js its code, its state and whether it has a rulings
// file. test/languages.test.mjs and e2e/language-choice.spec.mjs, which are
// the same on every card search, hold the list, the files beside it, the
// page and the build against this. Written with the list, by the same
// script, from the entries that are made with the languages' files; not
// edited by hand.
export default {
  switch: true,
  languages: [
    { code: "cs", state: "shipped", rulings: true },
    { code: "da", state: "shipped", rulings: true },
    { code: "de", state: "listed", rulings: true },
    { code: "es", state: "shipped", rulings: true },
    { code: "fi", state: "listed", rulings: true },
    { code: "fr", state: "shipped", rulings: true },
    { code: "hu", state: "shipped", rulings: true },
    { code: "it", state: "shipped", rulings: true },
    { code: "nl", state: "shipped", rulings: true },
    { code: "pl", state: "shipped", rulings: true },
    { code: "pt-br", state: "shipped", rulings: true },
    { code: "pt-pt", state: "shipped", rulings: true },
    { code: "sr", state: "shipped", rulings: true },
    { code: "sv", state: "shipped", rulings: true },
  ],
};
