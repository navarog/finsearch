import "./Suggest.css";

// Said above the guessed entries rather than offered as a "Did you mean" link,
// so the right card is one look away and not one more tap. The same file in
// wyrmsearch, finsearch and expeditions.
export default function SuggestionNote({ text }) {
  return (
    <p className="suggestion-note" role="status">
      Nothing matches “{text}”. Showing the closest names instead.
    </p>
  );
}
