// The count chips beside the search field ("7 mechs"): what a click on one
// does, and the words the page says about them. Pure functions with no
// React, so `npm run test:data` can test them in Node. The same file in
// wyrmsearch, finsearch and expeditions; test/count-chips.test.mjs pins it.
//
// A chip stands for one kind of entry. `selection` maps every kind to
// whether it is in the list, the way the view keeps it and the address
// writes it; every kind is in the list to begin with. Nothing here touches
// the format of the address.
//
// The rule. A chip says how many of its kind there are, so a click on it
// shows that kind:
//   - while every kind is in the list, a click keeps the clicked kind alone;
//   - after that, a click adds a kind to the list or takes it out again;
//   - taking out the last kind brings every kind back (an empty list is of
//     no use to anyone).
// A kind is "picked" when it is in the list and some other kind is not. So
// hiding one kind is still possible: pick one of the others, then the rest.
//
// `kinds` is the site's list of its chips, in the order they are drawn:
// `{ key, one, many, tip }`, with the kind's name for one entry and for
// several ("mech", "mechs") and, where the site has one, a longer name for
// the tooltip ("mechs (mech mats, not cards)").

const keysOf = (selection) => Object.keys(selection);
const withEvery = (selection, on) =>
  Object.fromEntries(keysOf(selection).map((kind) => [kind, on]));

/** Whether every kind is in the list, as it is when the page opens. */
export const allShown = (selection) => keysOf(selection).every((kind) => selection[kind]);

/** Whether `kind` was picked: it is in the list and some other kind is not. */
export const isPicked = (selection, kind) => !!selection[kind] && !allShown(selection);

/** What a click on the chip of `kind` does: "only", "add", "hide" or "all". */
export const clickDoes = (selection, kind) => {
  if (allShown(selection)) return "only";
  if (!selection[kind]) return "add";
  return keysOf(selection).some((other) => other !== kind && selection[other]) ? "hide" : "all";
};

/** The selection with every kind in the list. */
export const showAll = (selection) => withEvery(selection, true);

/** The selection with these kinds in the list as well. */
export const showAlso = (selection, kinds) => ({
  ...selection,
  ...Object.fromEntries(kinds.map((kind) => [kind, true])),
});

/** The selection after a click on the chip of `kind`. */
export const afterClick = (selection, kind) => {
  const does = clickDoes(selection, kind);
  if (does === "only") return { ...withEvery(selection, false), [kind]: true };
  if (does === "all") return showAll(selection);
  return { ...selection, [kind]: does === "add" };
};

/** "a", "a and b", "a, b and c". */
export const listWords = (words) =>
  words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/** What a click on a chip will do, in words: the chip's tooltip. */
export const clickSays = (does, kind) => {
  const name = kind.tip || kind.many;
  if (does === "only") return `Show only ${name}`;
  if (does === "add") return `Also show ${name}`;
  if (does === "hide") return `Hide ${name}`;
  return "Show all again";
};

/**
 * The chip's name for a screen reader: what it counts, whether that is
 * hidden, and what a click will do. `count` is what the list holds of the
 * kind, or would hold if the kind were in it.
 */
export const chipName = (kind, count, selection) => {
  const counted = `${count} ${count === 1 ? kind.one : kind.many}`;
  const says = clickSays(clickDoes(selection, kind.key), kind);
  return `${counted}${selection[kind.key] ? "" : ", hidden"}: ${says[0].toLowerCase()}${says.slice(1)}`;
};

/** The line under the chips; empty while every kind is in the list. */
export const shownSentence = (kinds, selection) => {
  if (allShown(selection)) return "";
  const shown = kinds.filter((kind) => selection[kind.key]).map((kind) => kind.many);
  return shown.length ? `Showing only ${listWords(shown)}.` : "Nothing is shown.";
};

/**
 * What the page says when the list is empty and kinds that are not in it
 * hold what was searched for. `hiddenIds` maps each such kind to the ids it
 * would add to the list (nothing at all while the list is not empty).
 * Returns null when they would add nothing; else the
 * sentence, the label of the button that shows them, and their kinds.
 * `guess` says the text matched nothing at all and these are the closest
 * names (src/suggest/).
 */
export const hiddenMatches = (kinds, hiddenIds, guess = false) => {
  const idsOf = (kind) => hiddenIds?.[kind.key] || [];
  const holding = kinds.filter((kind) => idsOf(kind).length);
  if (!holding.length) return null;
  const count = holding.reduce((sum, kind) => sum + idsOf(kind).length, 0);
  const one = count === 1;
  return {
    sentence: guess
      ? `Nothing matches. The closest ${one ? "name is" : "names are"} hidden.`
      : `${count} ${one ? "match is" : "matches are"} hidden.`,
    button: `Show ${listWords(holding.map((kind) => kind.many))}`,
    kinds: holding.map((kind) => kind.key),
  };
};
