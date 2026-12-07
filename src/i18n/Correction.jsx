// The button that opens the form for a better translation (README,
// "Languages"). A button, not a link: the form's address holds the
// language, and Google's tag reports the address of a clicked link. So the
// address is put together when the button is pressed and opened in a new
// tab, and no element of the page ever holds it (src/i18n/correction.mjs).
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import sites from "../footer/sites.json";
import { issueAddress } from "./correction.mjs";
import { useLanguage, useT } from "./language";
import { thisSite } from "./visitor";

/**
 * @param card, field, current, title  what the form is filled with (see
 *   issueAddress); all left out, the form opens with the language alone
 * @param labelledBy  ids of what names the button beside its own words:
 *   the text it is for, where a note has a button for each
 * Any other property goes to the button.
 */
export default function Correction({ card, field, current, title, labelledBy, id, className = "", ...rest }) {
  const t = useT();
  const { code } = useLanguage();
  const open = () => {
    const repository = sites.find((site) => site.id === thisSite())?.source;
    if (!repository) return;
    // "noopener": the form's tab gets no handle on this page.
    window.open(issueAddress({ repository, language: code, card, field, current, title }), "_blank", "noopener");
  };
  return (
    <button
      type="button"
      id={id}
      className={`correction-button ${className}`.trim()}
      aria-labelledby={labelledBy && id ? `${id} ${labelledBy}` : undefined}
      onClick={open}
      {...rest}
    >
      {t("Suggest a better translation")}
    </button>
  );
}
