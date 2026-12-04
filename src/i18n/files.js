// Fetches a file of the site's languages from the site's own folder
// (`i18n/` beside index.html), with the browser's own `import()`. Nothing
// here is run until a language other than English is asked for.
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
