// Fetches a file of the site's languages from the site's own folder
// (`i18n/` beside index.html), with the browser's own `import()`. On a site
// whose page says that it has languages, the list of them (`languages.js`)
// is fetched on every load: src/i18n/visitor.js asks for it. A language's
// own file is fetched only when the page is shown in that language, and its
// rulings when rulings are first shown in it. On a site whose page does not
// say so, nothing here is run until an address names a language.
//
// This file is a part of its own, loaded on demand (language.js), because a
// browser too old to know `import()` cannot read a script that holds one:
// it would lose this part only, not the site. The same file in wyrmsearch,
// finsearch and expeditions (test/i18n.test.mjs pins its checksum).
const folder = `${process.env.PUBLIC_URL}/i18n/`;

/** What `i18n/<name>.js` exports by default. */
export default function fetchFile(name) {
  return import(/* webpackIgnore: true */ `${folder}${name}.js`).then((module) => module.default);
}
