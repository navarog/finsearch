// Closest names for a search that found nothing. `mothdragn` is a typo of
// Genial Mothdragon, not a search with no answer.
//
// The same file in wyrmsearch, finsearch and expeditions (test/typo-search.test.mjs
// pins its checksum); each site passes in its own entries. It follows wingsearch's
// name suggestions (src/app/store/name-suggest.ts there): the same distance, the
// same allowance of edits per query length, six guesses out of a pool of sixty.
//
// Distance is optimal string alignment (Levenshtein plus adjacent swaps, each
// costing 1), taken between the query and every run of consecutive words in a
// name, with spaces, hyphens and punctuation taken out of both, so `lung dragn`,
// `lungdragon` and `dragn` all reach Redwood Lung Dragon. A query may also be the
// start of a word typed one key at a time (`mothdra`): the same distance measured
// against the best prefix of the name, ranked just after a whole-word match.
//
// Pure functions, no React: `npm run test:data` runs them in Node.

/** How many guesses are shown: one row of the widest grid. */
export const SUGGESTION_LIMIT = 6;

/**
 * How many of the closest names are put through the site's filters before the
 * list is cut to SUGGESTION_LIMIT, so that the closest names being filtered out
 * does not hide the next ones that pass.
 */
export const SUGGESTION_POOL = 60;

/**
 * Edits forgiven at each query length. Below four letters a slip cannot be told
 * from a different word, so a query that short has to be a whole word of a name
 * exactly, and below two letters it gets nothing.
 */
const allowedEdits = (length) =>
  length < 2 ? -1 : length < 4 ? 0 : length < 7 ? 1 : length < 10 ? 2 : 3;

const PREFIX_PENALTY = 0.5;

// Lower case, accents folded (Kākāpō is kakapo), icon tokens kept as their
// word (`[Egg] on your player mat` is `egg on your player mat`). The regular
// expressions here name their characters rather than use Unicode classes
// (\p{L}): the build spells those out for older browsers, at 9 kB gzipped.
const fold = (text) =>
  String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]+/g, "");

// Spaces, hyphens and dashes, apostrophes, quotes, brackets and other
// punctuation go.
const squash = (text) => text.replace(/[\s'’‘`"“”.,:;!?&()[\]{}/\\–—-]+/g, "");

// Whether `text` has a letter. In an alphabet with two cases that is a
// character with an upper and a lower form. A script without cases (Chinese,
// Japanese, Korean, Arabic, Hebrew, Thai, the scripts of India) is told by
// where its characters stand: from U+0370 on, outside the blocks of signs:
// punctuation, arrows, mathematical and other symbols (U+2000 to U+2BFF),
// Chinese and Japanese punctuation (U+3000 to U+303F), private use, the wide
// and small forms of punctuation and digits, and pictures (emoji). A digit
// written in such a script counts as a letter: a number typed in them is
// looked for among the names and finds none.
const SIGNS =
  /[\u2000-\u2bff\u3000-\u303f\ue000-\uf8ff\ufe00-\ufe6f\uff00-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffff]|[\ud83c-\ud83f][\udc00-\udfff]/g;
const hasLetter = (text) =>
  text.toLowerCase() !== text.toUpperCase() || /[\u0370-\uffff]/.test(text.replace(SIGNS, ""));

export const normalizeName = (text) => squash(fold(text));

const spansOf = (name) => {
  const words = fold(name).split(/[\s\-–—]+/).map(squash).filter(Boolean);
  const spans = [];
  for (let from = 0; from < words.length; from++)
    for (let to = from + 1; to <= words.length; to++)
      spans.push(words.slice(from, to).join(""));
  return spans;
};

/**
 * Optimal string alignment distance from `query` to `target`, and to the closest
 * prefix of `target`, or Infinity for either once it is certain to exceed
 * `limit`. Both come out of one table: the last row's final cell is the
 * whole-string distance, its smallest cell the prefix distance.
 */
const distance = (query, target, limit) => {
  const n = query.length;
  const m = target.length;
  let before = new Array(m + 1).fill(0);
  let previous = Array.from({ length: m + 1 }, (_, j) => j);
  let current = new Array(m + 1);
  for (let i = 1; i <= n; i++) {
    current[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = query[i - 1] === target[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && query[i - 1] === target[j - 2] && query[i - 2] === target[j - 1])
        value = Math.min(value, before[j - 2] + 1);
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > limit) return { whole: Infinity, prefix: Infinity };
    const recycled = before;
    before = previous;
    previous = current;
    current = recycled;
  }
  const whole = previous[m] <= limit ? previous[m] : Infinity;
  const prefix = Math.min(...previous);
  return { whole, prefix: prefix <= limit ? prefix : Infinity };
};

/**
 * The matcher for a site's entries: everything with a `name` (entries without
 * one, like Wyrmspan's cave cards, are never guessed). It is built on the first
 * query that needs it, so a visit without a typo never pays for it.
 */
export function nameSuggester(entries) {
  let built;
  const build = () =>
    entries
      .filter((entry) => entry.name)
      .map((entry) => ({
        id: entry.id,
        // Code points, so a letter outside the BMP is one edit and not two.
        spans: [...new Set(spansOf(entry.name))].map((span) => [...span]),
      }));

  return {
    /**
     * The closest entries, closest first, at most `limit`: `{ id, score }`,
     * where 0 is an exact whole word and lower is closer. Empty when nothing is
     * close enough.
     */
    suggest(query, limit) {
      const normalized = [...normalizeName(query)];
      const joined = normalized.join("");
      const edits = allowedEdits(normalized.length);
      // A query without a single letter (`125`, `?`) is not a misspelt name.
      if (edits < 0 || !hasLetter(joined)) return [];

      built = built || build();
      const scored = [];
      built.forEach((entry, order) => {
        let best = Infinity;
        for (const span of entry.spans) {
          // Too short to be within reach of the query even as a whole word.
          if (span.length < normalized.length - edits) continue;
          if (!edits) {
            // Exact whole words only: the start of a word is no evidence at this length.
            if (span.join("") === joined) best = 0;
          } else if (span.length > normalized.length + edits) {
            // Too long to be a whole-word match, so only its start can be.
            best = Math.min(
              best,
              distance(normalized, span.slice(0, normalized.length + edits), edits).prefix + PREFIX_PENALTY
            );
          } else {
            const { whole, prefix } = distance(normalized, span, edits);
            best = Math.min(best, whole, prefix + PREFIX_PENALTY);
          }
          if (best === 0) break;
        }
        // The prefix penalty only ranks; it does not count against the edits allowed.
        if (best < edits + 1) scored.push({ id: entry.id, score: best, order });
      });

      return scored
        .sort((a, b) => a.score - b.score || a.order - b.order)
        .slice(0, limit)
        .map(({ id, score }) => ({ id, score }));
    },
  };
}

/**
 * What to show for a text query the text search matched nothing for, before
 * any filter. Call it only then: a query that finds anything, even entries the
 * filters then hide, is not a typo and keeps its own (possibly empty) result.
 *
 * `allowed(id)` is the site's own filter, so a guess is never an entry the
 * player has filtered out. Returns the ids, closest first, and whether they are
 * a guess. They are not when the query is exactly a whole word of a name the
 * text search did not find (then only those entries are shown, without a note).
 */
export function suggestIds(suggester, text, allowed, limit = SUGGESTION_LIMIT, pool = SUGGESTION_POOL) {
  const suggestions = suggester.suggest(text, pool);
  const exact = suggestions.filter((suggestion) => suggestion.score === 0);
  const ids = (exact.length ? exact : suggestions)
    .map((suggestion) => suggestion.id)
    .filter(allowed)
    .slice(0, limit);
  return { ids, guess: ids.length > 0 && exact.length === 0 };
}
