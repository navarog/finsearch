// How the ability of a card stands to the rest of its card, by the layout:
// the one measure of e2e/all-players.spec.mjs (the symbol for "all players")
// and e2e/ability-under-name.spec.mjs (the card's name). A line is as high
// as the text's line height (the box the browser gives a line of letters is
// a little higher than that), a symbol is its picture's box, and one lies on
// another where they share more than half a pixel across and down.
import { pageAtRest } from "./fixtures.mjs";

/** The fonts have come and the page has drawn what it shows. */
export const settled = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await pageAtRest(page);
};

// The look itself, which runs in the page: at one card, or at each card of a list.
const look = (cards, { atTheFullLetter, whereItStood, nearer }) => {
  const of = (card) => {
    const column = card.querySelector(".ability-container");
    const name = card.querySelector(".name");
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
    ].map(([element, property, look]) => {
      const own = element.style.getPropertyValue(property);
      const forTheLook = look(own);
      if (forTheLook === "") element.style.removeProperty(property);
      else if (forTheLook) element.style.setProperty(property, forTheLook);
      return { element, property, own, changed: forTheLook !== null };
    });
    const [letter, lower, aside] = written.map((one) => one.own);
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
const asked = ({ atTheFullLetter = false, whereItStood = false, nearer = 0 } = {}) => ({ atTheFullLetter, whereItStood, nearer });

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
 * With `atTheFullLetter` the column's words are given the full letter for
 * the look. With `whereItStood` the column and the name stand where they
 * stood before either moved for the other, and with `nearer` (hundredths of
 * the card's width) each stands that much nearer to where it stood than the
 * fit put it: what the fit keeps free between the two. All get their own
 * again after the look.
 */
export const standing = (card, looks) => card.evaluate(look, asked(looks));

/**
 * standing() of each card of `cards`, in the page's order. One look at the
 * page for all of them: a list of every entry is looked at once and not
 * card by card, which takes a test with a trace several times as long.
 */
export const standingOfEach = (cards, looks) => cards.evaluateAll(look, asked(looks));
