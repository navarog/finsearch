import "./Suggest.css";
import { useT } from "../i18n/language";

// Said above the guessed entries rather than offered as a "Did you mean" link,
// so the right card is one look away and not one more tap. The same file in
// wyrmsearch, finsearch and expeditions.
export default function SuggestionNote({ text }) {
  const t = useT();
  return (
    <p className="suggestion-note" role="status">
      {t("Nothing matches “{text}”. Showing the closest names instead.", { text })}
    </p>
  );
}
