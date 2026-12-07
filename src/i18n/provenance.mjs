// Where a card's texts come from, in a language other than English: the
// printed edition of the game in that language, a machine, or somewhere
// that is named. A card's note says it of each text that is not the
// printed edition's (src/i18n/TranslationNote.jsx; README, "Languages").
// Pure functions with no React, so `npm run test:data` can test them in
// Node.
//
// A language's file says it card by card, beside the card's texts:
//   m   the keys of the texts a machine translated: ["name", "ability"]
//   c   the texts that have a credit, by key: { name: "Wikidata" } for a
//       species' usual name in the language, and any other name for
//       players' own wording, { ability: "the group's name" }
// A text of the file that is in neither is the printed edition's, and
// is never named. A text the file does not have is shown in English and
// is not the note's business.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).

import { translator } from "./i18n.mjs";

/** The credit that says a name is the species' usual one, from Wikidata. */
export const WIKIDATA = "Wikidata";

const has = (object, key) => !!object && typeof object === "object" && Object.prototype.hasOwnProperty.call(object, key);
const given = (over, key) => has(over, key) && over[key] !== null && over[key] !== undefined;
// The keys of the file that hold the text of `key`: itself, and what the
// site says holds the same text.
const fieldsOf = (key, also) => [key, ...(has(also, key) && Array.isArray(also[key]) ? also[key] : [])];

/**
 * What a language's part for a card (`over`) says of the card's texts.
 * `kinds` are the site's texts a language can replace, by key, each with
 * what the note calls it ("name", "ability" or "text"); `also` names, for
 * a key, the other keys of the file that hold the same text.
 * Returns `named`, a row for each text that is not the printed edition's
 * (`key`, `kind`, `from`: "machine", "wikidata" or "players", and the
 * `credit` as it is written), in the order of `kinds`; and `printed`:
 * whether the language gives a text of the card that is the printed
 * edition's.
 */
export function provenanceOf(over, kinds, also = {}) {
  const named = [];
  let printed = false;
  if (!over || typeof over !== "object") return { named, printed };
  const machine = Array.isArray(over.m) ? over.m : [];
  for (const [key, kind] of Object.entries(kinds)) {
    if (!fieldsOf(key, also).some((field) => given(over, field))) continue;
    const credit = has(over.c, key) && typeof over.c[key] === "string" ? over.c[key].trim() : "";
    if (credit) named.push({ key, kind, from: credit === WIKIDATA ? "wikidata" : "players", credit });
    else if (machine.includes(key)) named.push({ key, kind, from: "machine", credit: null });
    else printed = true;
  }
  return { named, printed };
}

// What is known of an entry as it is shown, by the entry itself: the
// catalogue of a language tells it once, and the page asks when it draws.
const told = new WeakMap();

/**
 * For a site's catalogue: `shown`, the entry `english` in a language, with
 * what the language's part for it (`over`) says of its texts kept for the
 * page. The site says what its texts are:
 *   kinds, also   as for provenanceOf
 *   text(entry, key)  the text of `key` as one string, for the form
 *   title         what the card is called in English, for the form
 *   lay(over)     the English entry with `over` laid over it, as the
 *                 catalogue does it
 * An entry none of whose texts is named is handed back as it is.
 */
export function withNote(english, shown, over, { kinds, also = {}, text, title, lay }) {
  const { named, printed } = provenanceOf(over, kinds, also);
  if (!named.length) return shown;
  // Never the English entry itself: English has no note.
  const entry = shown === english ? { ...shown } : shown;
  const record = {
    id: english.id,
    title,
    named: named.map((row) => ({ ...row, current: String(text(entry, row.key) ?? "") })),
    // Whether a machine translated one of them: the note's sentence says
    // so only then.
    machine: named.some((row) => row.from === "machine"),
    printed,
    english: false,
  };
  let other = null;
  // The same entry with the named texts in English, and the rest as shown.
  record.inEnglish = () => {
    if (!other) {
      const rest = { ...over };
      for (const { key } of named) for (const field of fieldsOf(key, also)) delete rest[field];
      other = { ...lay(rest) };
      told.set(other, { ...record, english: true });
    }
    return other;
  };
  told.set(entry, record);
  return entry;
}

/** What the note of an entry says, as withNote kept it; null for an entry
 * that has no note. */
export const noteOf = (entry) => (entry && told.get(entry)) || null;

/**
 * What the element that draws the text `key` of `entry` carries, to spread
 * on it: a mark by which the open note tints it, and, where the text is
 * shown in English on the visitor's wish, the language and direction of
 * English. Null for a text the note does not name.
 */
export function textMarks(entry, key) {
  const record = noteOf(entry);
  if (!record || !record.named.some((row) => row.key === key)) return null;
  return record.english ? { "data-translation": key, lang: "en", dir: "ltr" } : { "data-translation": key };
}

const english = translator(null);

/** The lookup to draw the text `key` of `entry` with: `t`, the one of the
 * language shown, unless the text is shown in English on the visitor's
 * wish. English words are found, split into sentences and named by
 * English rules. */
export const lookupFor = (entry, key, t) => (textMarks(entry, key)?.lang ? english : t);

// What a language's file as a whole says, worked out once for each file.
const files = new WeakMap();
function wholeFile(file) {
  if (!file || typeof file !== "object") return { machine: false, notes: false };
  if (!files.has(file)) {
    const cards = file.cards && typeof file.cards === "object" ? Object.values(file.cards) : [];
    const byMachine = cards.some((over) => Array.isArray(over?.m) && over.m.length > 0);
    const credited = cards.some((over) => over?.c && typeof over.c === "object" && Object.keys(over.c).length > 0);
    files.set(file, { machine: file.machine === true || byMachine, notes: byMachine || credited });
  }
  return files.get(file);
}

/** Whether a language's file holds a text a machine translated: its
 * interface (`machine: true`), or a text of a card. The footer says so. */
export const machineIn = (file) => wholeFile(file).machine;

/** Whether a language's file says of any card's text that it is not the
 * printed edition's: whether cards have notes in that language. */
export const notesIn = (file) => wholeFile(file).notes;
