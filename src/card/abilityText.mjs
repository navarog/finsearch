// How the text of an ability is cut into the pieces Card.jsx draws. No React
// here, so `npm run test:data` can run it (test/i18n.test.mjs).

// Icons joined by "+": `[A] + [B]`, drawn as one row.
const ROW = "\\[(?:[^\\[\\]]+)](?:\\s*\\+\\s*\\[[^\\[\\]]+])+";
// A number of points with its [Wave], or the text between two icons, or an
// icon. Text is whatever stands between icons, in any script: the pattern
// names the brackets, not the letters of one language.
const PIECE = "\\d+ ?\\[Wave\\]|[^\\[\\]]+|\\[[\\w-]+\\]";

/** Whether `piece` is a row of icons joined by "+". */
export const isRow = (piece) => !!piece.match(ROW);

/** `text` in pieces, in order: rows (with `matchRows`), points, icons and
 * the text between them. A piece of nothing but spaces is left out. */
export const abilityPieces = (text, matchRows = true) => {
  const pattern = matchRows ? new RegExp(`(${ROW}|${PIECE})`, "gi") : new RegExp(`(${PIECE})`, "gi");
  return text.split(pattern).filter((piece) => piece && piece.trim());
};
