// How the ability of a card stands to the rest of its card, by the layout:
// the one measure of e2e/all-players.spec.mjs (the symbol for "all players")
// and e2e/ability-under-name.spec.mjs (the card's name). A line is as high
// as the text's line height (the box the browser gives a line of letters is
// a little higher than that), a symbol is its picture's box, and one lies on
// another where they share more than half a pixel across and down.
// e2e/long-name.spec.mjs asks the same look how the card's name stands: to
// its own place, to the fish's picture and to its tags.
import { readFileSync } from "node:fs";
import { expect, pageAtRest } from "./fixtures.mjs";

/** The fonts have come and the page has drawn what it shows. */
export const settled = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
};

// The look itself, which runs in the page: at one card, or at each card of a list.
const look = (cards, { atTheFullLetter, whereItStood, nearer, atTheFullName }) => {
  const of = (card) => {
    const column = card.querySelector(".ability-container");
    const name = card.querySelector(".name");
    const title = name.querySelector(".title");
    const fish = card.querySelector(".silhouette");
    const players = column.querySelector("img.AllPlayers");
    const tenth = (px) => Math.round(px * 10) / 10;
    const into = (piece, other) => {
      const across = Math.min(piece.right, other.right) - Math.max(piece.left, other.left);
      const down = Math.min(piece.bottom, other.bottom) - Math.max(piece.top, other.top);
      return across > 0.5 && down > 0.5 ? tenth(Math.min(across, down)) : 0;
    };
    const inside = (piece, box) =>
      piece.left >= box.left - 0.5 && piece.right <= box.right + 0.5 && piece.top >= box.top - 0.5 && piece.bottom <= box.bottom + 0.5;
    const frame = card.getBoundingClientRect();
    const whole = { left: frame.left + card.clientLeft, top: frame.top + card.clientTop };
    whole.right = whole.left + card.clientWidth;
    whole.bottom = whole.top + card.clientHeight;
    // What the fit wrote on the column and on the name, and the look asked for.
    const moved = (own) => (whereItStood ? "" : nearer && own ? `${Math.max(0, parseFloat(own) - (nearer * card.clientWidth) / 100)}px` : null);
    const written = [
      [column, "--ability-letter", () => (atTheFullLetter ? "1" : null)],
      [column, "--ability-lower", moved],
      [name, "--name-aside", moved],
      // The name at the full letter and with no word broken, as it stood before a name was fitted.
      [title, "--name-letter", () => (atTheFullName ? "" : null)],
      [title, "--name-long-word", () => (atTheFullName ? "" : null)],
    ].map(([element, property, look]) => {
      const own = element.style.getPropertyValue(property);
      const forTheLook = look(own);
      if (forTheLook === "") element.style.removeProperty(property);
      else if (forTheLook) element.style.setProperty(property, forTheLook);
      return { element, property, own, changed: forTheLook !== null };
    });
    const [letter, lower, aside, nameLetter, nameLongWord] = written.map((one) => one.own);
    const hundredths = (px) => Math.round((px / card.clientWidth) * 10000) / 100;
    // The lines of the texts in a part of the card, and its pictures.
    const linesOf = (part) => {
      const lines = [];
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.nodeValue.trim();
        if (!text) continue;
        const lineHeight = parseFloat(getComputedStyle(node.parentElement).lineHeight);
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          const higher = Math.max(0, rect.height - lineHeight) / 2;
          lines.push({ what: `"${text}"`, box: node.parentElement.closest(".ability")?.getBoundingClientRect(), left: rect.left, right: rect.right, top: rect.top + higher, bottom: rect.bottom - higher });
        }
      }
      return lines;
    };
    const picturesOf = (part) =>
      [...part.querySelectorAll("img")].filter((picture) => picture !== players).map((picture) => {
        const box = picture.getBoundingClientRect();
        return { what: picture.alt, left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      });
    const partsOf = (selector, what) =>
      [...card.querySelectorAll(selector)].map((part) => {
        const box = part.getBoundingClientRect();
        return { what, left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      });
    const named = [...linesOf(name), ...picturesOf(name).map((tag) => ({ ...tag, what: `the tag ${tag.what}` }))];
    const marks = [...partsOf(".expansion-logo", "the expansion's mark"), ...partsOf(".corner-overlay.bottom-right", "the starter's corner")];
    const beside = [...partsOf(".cost", "the cost"), ...partsOf(".zones", "the zones")];
    const symbol = players?.getBoundingClientRect();
    const found = { latin: card.querySelector(".latin").textContent.trim(), under: [], onTheName: [], outside: [], onAMark: [], nameOn: [], leftOfTheName: 100, letter, lower, aside, brokeAWord: !!column.style.getPropertyValue("--ability-long-word") };
    // The name by itself: its lines against its own place, the latin name against the fish's picture, the tags against both.
    const nameLines = linesOf(title);
    const latinName = card.querySelector(".latin");
    const latinLines = linesOf(latinName);
    const tags = picturesOf(title);
    const place = title.getBoundingClientRect();
    const first = nameLines.filter((line) => line.top < Math.min(...nameLines.map((each) => each.top)) + 0.5);
    Object.assign(found, {
      nameLetter,
      nameBrokeAWord: !!nameLongWord,
      nameLines: new Set(nameLines.map((line) => Math.round(line.top))).size,
      nameOutOfPlace: nameLines
        .map((line) => Math.max(place.left - line.left, line.right - place.right))
        .filter((out) => out > 0.5)
        .map((out) => `a line of the name reaches ${tenth(out)} px out of the name's place`),
      // By the latin name's own box, which is its line: the box of the letters is not set evenly round the line.
      latinUnder: fish ? hundredths(Math.max(0, latinName.getBoundingClientRect().bottom - fish.getBoundingClientRect().top)) : 0,
      tagsOn: tags.flatMap((tag) => [...nameLines, ...latinLines].filter((line) => into(tag, line)).map((line) => `the tag ${tag.what} on ${line.what} by ${into(tag, line)} px`)),
      tagsBehind: tags.length && first.length ? hundredths(Math.min(...tags.map((tag) => tag.left)) - Math.max(...first.map((line) => line.right))) : null,
      tagsLower: tags.length && first.length ? tenth(Math.max(0, Math.max(...tags.map((tag) => tag.bottom)) - Math.max(...first.map((line) => line.bottom)))) : 0,
    });
    const lines = linesOf(column);
    const pictures = picturesOf(column);
    for (const piece of [...lines, ...pictures]) {
      if (symbol && into(piece, symbol)) found.under.push(`${piece.what} by ${into(piece, symbol)} px`);
      for (const other of named) if (into(piece, other)) found.onTheName.push(`${piece.what} on ${other.what} by ${into(piece, other)} px`);
      for (const mark of marks) if (into(piece, mark)) found.onAMark.push(`${piece.what} on ${mark.what} by ${into(piece, mark)} px`);
      if (!inside(piece, whole)) found.outside.push(`${piece.what} outside the card`);
    }
    for (const line of lines) if (!inside(line, line.box)) found.outside.push(`${line.what} outside its box`);
    for (const piece of named) {
      for (const part of beside) if (into(piece, part)) found.nameOn.push(`${piece.what} on ${part.what} by ${into(piece, part)} px`);
      if (!inside(piece, whole)) found.nameOn.push(`${piece.what} outside the card`);
      // What stands left of the piece in its rows, or the card's edge: how far from it.
      const left = Math.max(whole.left, ...beside.filter((part) => Math.min(piece.bottom, part.bottom) - Math.max(piece.top, part.top) > 0.5 && part.right <= piece.left).map((part) => part.right));
      found.leftOfTheName = Math.min(found.leftOfTheName, Math.round(((piece.left - left) / card.clientWidth) * 10000) / 100);
    }
    if (players) {
      // The box in the middle of the column's own room, as it stood before.
      const box = players.closest(".ability");
      const style = getComputedStyle(column);
      const room = column.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const top = column.getBoundingClientRect().top + column.clientTop + parseFloat(style.paddingTop);
      const lastLine = top + (room + box.getBoundingClientRect().height) / 2 - parseFloat(getComputedStyle(box).paddingBottom);
      found.inTheMiddle = tenth(lastLine - symbol.top);
      found.overTheColumn = tenth(column.getBoundingClientRect().top - box.getBoundingClientRect().top);
    }
    for (const { element, property, own, changed } of written) if (changed) own ? element.style.setProperty(property, own) : element.style.removeProperty(property);
    return found;
  };
  return Array.isArray(cards) ? cards.map(of) : of(cards);
};
const asked = ({ atTheFullLetter = false, whereItStood = false, nearer = 0, atTheFullName = false } = {}) => ({ atTheFullLetter, whereItStood, nearer, atTheFullName });

/**
 * How the ability of `card` stands:
 *
 * - `onTheName`: every line and symbol of it that lies on a line of the
 *   card's name or latin name, or on a tag behind the name.
 * - `outside`: every line that is not inside its box (the `.ability` around
 *   it) or not inside the card, and every symbol that is not inside the
 *   card. The card is what it shows: it cuts at the inner edge of its border.
 * - `under`: every line of its texts and every other symbol that reaches
 *   under the symbol for "all players", with how far in pixels.
 * - `onAMark`: every line and symbol of it that lies on a mark at the card's
 *   foot: the expansion's mark, or a starter card's corner.
 * - `nameOn`: every line of the name and of the latin name, and every tag,
 *   that lies on the card's cost or zones or is not inside the card: where
 *   a name that gave way to the ability must not come. `leftOfTheName`: how
 *   much is free between the name and what stands left of it in its rows
 *   (the cost, the zones, else the card's edge), in hundredths of the
 *   card's width.
 * - `letter`: the smaller letter the column took, "" for the full one, and
 *   `brokeAWord`: whether a word of it had to be broken.
 * - `lower`: how far the column came down to stand clear of the name, and
 *   `aside`: how far the name went left for it; "" where they did not.
 * - With the symbol for "all players": `inTheMiddle`, how far the box's last
 *   line would reach under the symbol's top if the box stood in the column's
 *   middle, in pixels; and `overTheColumn`, how far the box reaches out at
 *   the column's top, in pixels (negative is the room it leaves there).
 *
 * And how the card's name stands:
 *
 * - `nameLetter`: the smaller letter the name took, "" for the full one,
 *   `nameBrokeAWord`: whether a word of it had to be broken, and
 *   `nameLines`: on how many lines it stands.
 * - `nameOutOfPlace`: every line of the name that reaches out of the name's
 *   own place (a word wider than the place), with how far in pixels.
 * - `latinUnder`: how far the latin name's line ends under the top of the
 *   fish's picture, which is drawn over it, in hundredths of the card's
 *   width; 0 where it ends above the picture, or the entry has none.
 * - `tagsOn`: every tag behind the name that lies on a line of the name or
 *   of the latin name. `tagsBehind`: how far behind the end of the name's
 *   first line the first tag begins, in hundredths of the card's width
 *   (null without a tag), and `tagsLower`: how far a tag reaches under that
 *   line's foot, in pixels.
 *
 * With `atTheFullLetter` the column's words are given the full letter for
 * the look. With `whereItStood` the column and the name stand where they
 * stood before either moved for the other, and with `nearer` (hundredths of
 * the card's width) each stands that much nearer to where it stood than the
 * fit put it: what the fit keeps free between the two. With `atTheFullName`
 * the name is given the full letter, and no word of it is broken: the tags
 * keep the place they have behind the fitted name. All get their own again
 * after the look.
 */
export const standing = (card, looks) => card.evaluate(look, asked(looks));

/**
 * standing() of each card of `cards`, in the page's order. One look at the
 * page for all of them: a list of every entry is looked at once and not
 * card by card, which takes a test with a trace several times as long.
 */
export const standingOfEach = (cards, looks) => cards.evaluateAll(look, asked(looks));

const ENTRIES = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8")).length;

/** standing() of every entry of the site, in the language of `lang` ("" is English), all drawn and at rest. */
export const standingOfEveryEntry = async (page, lang, looks) => {
  await page.goto(lang ? `./?lang=${lang}` : "./");
  const shown = page.locator(".cards-container .card");
  await expect(shown.first()).toBeVisible();
  // The list shows thirty entries more each time its end is reached.
  const toTheEnd = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return shown.count();
  };
  await expect.poll(toTheEnd, { intervals: [100], timeout: 30_000, message: "the entries drawn" }).toBe(ENTRIES);
  await settled(page);
  return standingOfEach(shown, looks);
};
