// The one line of a first visit, under the search panel: what the site did
// with the browser's language, and the way out of it. It is drawn only
// where the site has a language besides English, to a visitor who has not
// chosen a language and whose address names none
// (firstVisit in src/i18n/languages.mjs).
//
// Where the site shows the browser's language by itself (a language that a
// printed edition or a reader stands behind), the line says so in that
// language, with two buttons: "English", which is always that word, and
// "Keep" with the language's name. Where it does not, the page is English
// and the line offers the browser's language with one button, in that
// language where the list of languages has the sentence, marked with the
// language and its direction.
//
// A press on a button is a choice, and the line goes with it. It is a line,
// not a banner: it stands in the page and covers nothing.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import "./Languages.css";
import { ENGLISH } from "./i18n.mjs";
import { useLanguage, useT } from "./language";
import { ENGLISH_ENTRY, firstVisit } from "./languages.mjs";
import { useVisitor } from "./visitor";

/**
 * @param language  the code of the language the view is in
 * @param named     the language the address names, if it names one
 * @param onPick    called with the code of the language a visitor chose
 */
export default function FirstVisit({ language, named, onPick }) {
  const t = useT();
  const visitor = useVisitor();
  const shown = useLanguage();
  if (!visitor.known) return null;
  const line = firstVisit({ list: visitor.list, visitor, language, named });
  if (!line) return null;
  const { entry } = line;

  if (line.kind === "shown") {
    // Said in the language itself, so only once its texts have arrived.
    if (shown.code !== language) return null;
    return (
      <div className="page-edge first-visit-slot">
        <div className="first-visit" role="status">
          <p>{t("Shown in {language}, the language of your browser.", { language: entry.name })}</p>
          <div className="first-visit-ways">
            <button type="button" className="first-visit-way" lang={ENGLISH} dir="ltr" onClick={() => onPick(ENGLISH)}>
              {ENGLISH_ENTRY.name}
            </button>
            <button type="button" className="first-visit-way" onClick={() => onPick(language)}>
              {t("Keep {language}", { language: entry.name })}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-edge first-visit-slot">
      <div className="first-visit" role="status" lang={entry.offer ? entry.tag : undefined} dir={entry.offer ? entry.dir : undefined}>
        <p>{entry.offer || t("This site is also in {language}, as a machine translation.", { language: entry.name })}</p>
        <div className="first-visit-ways">
          <button type="button" className="first-visit-way" lang={entry.tag} dir={entry.dir} onClick={() => onPick(entry.code)}>
            {entry.name}
          </button>
        </div>
      </div>
    </div>
  );
}
