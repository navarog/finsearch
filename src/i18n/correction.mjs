// The address of the form for a better translation: a new issue of the
// site's repository, with the form's fields filled from what the visitor
// was looking at (.github/ISSUE_TEMPLATE/translation.yml; GitHub fills a
// form's fields from the address by their id). Pure functions with no
// React, so `npm run test:data` can test them in Node.
//
// The address is put together when the button is pressed and is never an
// element's: Google's tag reports the address of a clicked link, and this
// one holds the language (src/i18n/Correction.jsx; README, "Languages").
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).

/** The form's file in the repository. */
export const FORM = "translation.yml";

/** The text shown is handed over only while the whole address is shorter
 * than this: a long text in a script that takes many bytes would make an
 * address a browser or the server cuts off. */
export const LIMIT = 2000;

/**
 * The address of a new issue with the form's fields filled.
 * @param repository the repository's address, "https://github.com/<owner>/<name>"
 * @param language   the language's code
 * @param title      what the card (or ruling) is called in English, for the issue's title
 * @param card       the card's id, or the ruling's
 * @param field      which text of it, by its key in the language's file
 * @param current    the text as it is shown
 */
export function issueAddress({ repository, language, title = "", card = "", field = "", current = "" }) {
  const address = (withCurrent) => {
    const fields = new URLSearchParams();
    fields.set("template", FORM);
    fields.set("title", `[${language}] ${title}`.trim());
    fields.set("language", language);
    if (card !== "") fields.set("card", String(card));
    if (field) fields.set("field", field);
    if (withCurrent) fields.set("current", current);
    return `${repository}/issues/new?${fields}`;
  };
  const whole = address(!!current);
  return whole.length < LIMIT ? whole : address(false);
}
