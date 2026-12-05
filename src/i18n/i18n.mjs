// The lookup every text of the interface goes through, so that the site can
// be shown in another language, and the rules for `lang` in the address.
// Pure functions with no React and no browser, so `npm run test:data` can
// test them in Node. The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
//
// English is what the code says: a text is looked up by its English wording,
// and a language that has no translation for it shows the English. So with
// no language loaded every function here hands back what it was given.
//
// A language's file (see README, "Languages") is an object:
//   language     its tag for <html lang>, e.g. "de" or "zh-Hans"
//   dir          "rtl" for a language written right to left
//   sentenceEnd  the one character that ends a sentence, "." when left out
//   texts        English text -> translation; for a text with a count, a
//                translation or an object of them by plural category
//                ({ one, few, many, other })
//   symbols      a card symbol, by the name the cards have for it ("Egg" for
//                [Egg], which is its picture's file name) -> its name in
//                words, for those who cannot see it
//   cards        the card's key (its id) -> the card's texts, laid over the
//                English card

export const ENGLISH = "en";

/** The parameter of the address that names the language. */
export const LANG_PARAM = "lang";

// A language code as the address may hold it: two or three letters, then
// up to three parts of two to eight letters or digits (`pt-br`, `zh-hans`).
const CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8}){0,3}$/;

/** `raw` as a language code, in lower case, or null when it is none. */
export const languageCode = (raw) => {
  const code = String(raw ?? "").trim().toLowerCase();
  return CODE.test(code) ? code : null;
};

// Reading an address, the same rule on every card search:
// 1. it names a language: that language, for that view;
// 2. it names none and holds a search text: English. Links with a search
//    text were shared from an English site and look for English words;
// 3. it names none and holds no search text: the visitor's own language.
// `own` is the visitor's own language. Until a visitor can choose one, that
// is English.
export const languageOf = (raw, hasSearchText, own = ENGLISH) =>
  languageCode(raw) || (hasSearchText ? ENGLISH : own);

/** Writing it: the language is named only where the address would be read
 * as another one without it. Null when it is not to be named. */
export const languageToWrite = (language, hasSearchText, own = ENGLISH) =>
  language === (hasSearchText ? ENGLISH : own) ? null : language;

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// "{count} rulings" with { count: 3 } is "3 rulings". A name that is not
// given stays as it is written.
const fill = (text, values) =>
  values ? text.replace(/\{(\w+)\}/g, (whole, name) => (has(values, name) ? String(values[name]) : whole)) : text;

// The same as a list, each value a piece of its own: "{game} cards" with
// { game: "Wyrmspan" } is ["Wyrmspan", " cards"].
const fillInPieces = (text, values) =>
  text
    .split(/(\{\w+\})/)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      return name !== undefined && has(values, name) ? String(values[name]) : part;
    })
    .filter((part) => part !== "");

// "see the <link>rules page</link>." in pieces: text, and text inside a tag.
// Tags do not nest.
const pieces = (text) => {
  const parts = text.split(/<(\w+)>([^<]*)<\/\1>/);
  const list = [];
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]) list.push({ text: parts[i] });
    if (i + 1 < parts.length) list.push({ tag: parts[i + 1], text: parts[i + 2] });
  }
  return list;
};

/** `text` as it is shown: without its note. What follows a bar is a note
 * that tells two texts apart which read the same in English and are not
 * the same thing ("mechs" in a list, "mechs|after a number"). The note is
 * part of what the text is looked up by and is never shown. */
export const withoutNote = (text) => text.split("|")[0];

/** The tag of `file`'s language if the browser can sort by it, else none. */
export const sortingLocale = (file) => {
  try {
    return file && Intl.Collator.supportedLocalesOf([file.language]).length ? file.language : undefined;
  } catch {
    return undefined;
  }
};

function make(file) {
  const texts = file?.texts || {};
  const symbols = file?.symbols || {};
  const language = file?.language || ENGLISH;
  const find = (text) => (typeof texts[text] === "string" ? texts[text] : withoutNote(text));

  let rules;
  const category = (count) => {
    try {
      rules = rules || new Intl.PluralRules(language);
      return rules.select(count);
    } catch {
      return "other";
    }
  };

  /** `text` in the language shown, with `values` put in for its {names}. */
  const t = (text, values) => fill(find(text), values);

  /** A text with a count: `one` for exactly one, `other` for the rest, as
   * in English. A language with more forms gives the `other` text an object
   * of them by plural category. {count} is filled in. */
  t.plural = (count, one, other, values) => {
    const forms = texts[other];
    const text =
      forms && typeof forms === "object"
        ? [forms[category(count)], forms.other].find((form) => typeof form === "string") ??
          withoutNote(count === 1 ? one : other)
        : find(count === 1 ? one : other);
    return fill(text, { count, ...values });
  };

  /** A text as the list of its pieces, for a page that is put together
   * from them. Each value is a piece of its own. A part inside a tag is
   * handed to `values[tag]`, as the list of its own pieces and a key, and
   * what that returns stands in the part's place.
   *
   * The values are pieces because the page was put together that way while
   * the code said `{game} cards` between two tags, and a browser draws the
   * line under a link piece by piece: only from the same pieces is the
   * English site drawn to the pixel as it was. */
  t.rich = (text, values = {}) =>
    pieces(find(text)).flatMap((piece, key) => {
      const parts = fillInPieces(piece.text, values);
      const handler = piece.tag && has(values, piece.tag) ? values[piece.tag] : null;
      return typeof handler === "function" ? [handler(parts, key)] : parts;
    });

  /** Words as a list: "a", "a and b", "a, b and c". By the browser's own
   * rule for the language where it has one. English is written by the two
   * texts below, as the site wrote it before (the browser's English puts a
   * comma before "and"), and so is a language the browser has no rule
   * for, which can translate the two. */
  t.list = (words) => {
    const list = words.map(String);
    if (language !== ENGLISH) {
      try {
        if (Intl.ListFormat.supportedLocalesOf([language]).length)
          return new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(list);
      } catch {
        // A browser without Intl.ListFormat: the two texts.
      }
    }
    if (list.length < 2) return list.join("");
    const start = list.slice(0, -1).reduce((sofar, next) => t("{list}, {next}", { list: sofar, next }));
    return t("{list} and {last}", { list: start, last: list[list.length - 1] });
  };

  /** The name in words of a card symbol, for those who cannot see it. */
  t.symbol = (name) => (typeof symbols[name] === "string" ? symbols[name] : name);

  /** In capitals, by the language's own rules. */
  t.upper = (text) => {
    if (language === ENGLISH) return text.toUpperCase();
    try {
      return text.toLocaleUpperCase(language);
    } catch {
      return text.toUpperCase();
    }
  };

  t.language = language;
  t.dir = file?.dir === "rtl" ? "rtl" : "ltr";
  t.sentenceEnd = typeof file?.sentenceEnd === "string" && [...file.sentenceEnd].length === 1 ? file.sentenceEnd : ".";
  return t;
}

const english = make(null);
const made = new WeakMap();

/** The lookup for a language's file; for English when there is none. The
 * same function for the same file, so it can be compared. */
export function translator(file) {
  if (!file) return english;
  if (!made.has(file)) made.set(file, make(file));
  return made.get(file);
}

/** `entry` with the language's texts (`over`) laid over its fields named in
 * `fields`. Only those fields, and only by a text: a language's file can
 * change what a card says, never what it is. `entry` itself when nothing
 * is laid over it. */
export const layOver = (entry, over, fields) => {
  if (!over) return entry;
  let out = entry;
  for (const field of fields) {
    if (typeof over[field] !== "string" || over[field] === entry[field]) continue;
    if (out === entry) out = { ...entry };
    out[field] = over[field];
  }
  return out;
};

/** `text` with every character that means something in a regular
 * expression made plain. */
export const plainPattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
