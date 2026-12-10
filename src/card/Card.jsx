import React, { useRef, useEffect, useLayoutEffect, useState } from "react";
import "./Card.scss";
import WaveIcon from "../assets/icons/Wave.svg";
import FishEggIcon from "../assets/icons/FishEgg.svg";
import { abilityPieces, isRow } from "./abilityText.mjs";
import { useT } from "../i18n/language";
import { lookupFor, textMarks } from "../i18n/provenance.mjs";

// `t` in the functions below is the lookup of the language shown
// (src/i18n/i18n.mjs): every text goes through it, and `t.symbol` names an
// icon for those who cannot see it.

const getNameIcons = (data, t) => {
  const iconFields = ["Predator", "Bioluminescent", "Camouflage", "Electric", "Venomous"];

  const icons = iconFields.reduce((acc, key) => {
    if (data[key]) {
      acc.push(...Array(data[key]).fill(key));
    }
    return acc;
  }, []);

  return icons.map((icon, index) => <img className="text-icon" key={index} src={require(`../assets/icons/${icon}.svg`)} alt={t.symbol(icon)}></img>)
}

const getCostIcons = (data, t) => {
  const fields = {
    "cardCost": "DrawCard",
    "eggCost": "FishEgg",
    "youngCost": "YoungFish",
    "consuming": "ConsumeFish",
    "schoolFishCost": "SchoolFish"
  }

  const icons = Object.keys(fields).reduce((acc, key) => {
    if (data[key]) {
      acc.push(...Array(data[key]).fill(fields[key]));
    }
    return acc;
  }, []);

  if (icons.length === 0)
    icons.push('NoCost');

  return icons.map((icon, index) => <img key={index} src={require(`../assets/icons/${icon}.svg`)} alt={t.symbol(icon)}></img>)
}

const getZoneIcons = (data, t) => {
  const fields = {
    "sunlight": "Sun",
    "twilight": "Dusk",
    "midnight": "Night"
  }

  const icons = Object.keys(fields).reduce((acc, key) => {
    if (data[key]) {
      if (key === "midnight" && data[key] === 2)
        acc.push("PlayFishBottomRow")
      else
        acc.push(fields[key]);
    }
    return acc;
  }, []);

  if (data.coralCost) {
    const [coralType, countStr] = data.coralCost.split(':');
    const count = parseInt(countStr);
    const iconName = coralType.charAt(0).toUpperCase() + coralType.slice(1) + 'Coral';
    const coralImgs = Array(count).fill(null).map((_, i) =>
      <img className={iconName} key={`c${i}`} src={require(`../assets/icons/${iconName}.svg`)} alt={t.symbol(iconName)}/>
    );
    return icons.map((icon, index) =>
      <div key={index} style={{display:'flex',flexDirection:'row',alignItems:'center',gap:'1cqw'}}>
        <img src={require(`../assets/icons/${icon}.svg`)} alt={t.symbol(icon)}/>
        {coralImgs}
      </div>
    );
  }

  return icons.map((icon, index) => <img key={index} src={require(`../assets/icons/${icon}.svg`)} alt={t.symbol(icon)}></img>)
}

const getZoneClass = (data) => {
  const fields = ["sunlight", "twilight", "midnight"];

  return fields.reduce((acc, key) => {
    if (data[key])
      acc += key[0]
    return acc;
  }, "");
}

const lengthNames = (t) => ({
  Small: t("Small"),
  Medium: t("Medium"),
  Large: t("Large"),
});

const getLengthIcon = (length, t) => {
  let icon = "Small"

  if (length < 50)
    icon = "Small";
  else if (length < 150)
    icon = "Medium";
  else
    icon = "Large";

  return <img src={require(`../assets/icons/FishLength${icon}.svg`)} alt={lengthNames(t)[icon]}></img>
}

const getCardBackground = (data) => {
  const background = data.band || "base";
  return require(`../assets/backgrounds/${background}.webp`);
}

const processAbilityText = (text, t, matchRows = true) => {
  // The text in pieces: rows of icons, points, icons and the text between
  // them (abilityText.mjs)
  const parts = abilityPieces(text, matchRows);
  const mapped = parts.map((part, index) => {
    if (isRow(part))
      return <div key={index} className="ability-row">{processAbilityText(part, t, false)}</div>;
    if (part.includes("[Wave]"))
      return <div key={index} className="ability-points">{part.split("[Wave]")[0].trim()}<img src={WaveIcon} alt={t("Wave")}></img></div>;
    if (part.startsWith("[") && part.endsWith("]")) {
      const name = part.slice(1, -1);
      return <img className={name} key={index} src={require(`../assets/icons/${name}.svg`)} alt={t.symbol(name)}></img>;
    }
    return <div key={index} className="ability-text">{part.trim()}</div>;
  });

  const result = [];
  let iconRun = [];

  const flushIconRun = () => {
    if (iconRun.length > 1) {
      const counts = {};
      iconRun.forEach(el => { counts[el.props.className] = (counts[el.props.className] || 0) + 1; });
      const countClasses = Object.entries(counts).map(([name, n]) => `${name}-${n}`).join(' ');
      result.push(
        <span key={`ig-${result.length}`} className={`icon-group ${countClasses}`}>
          {iconRun}
        </span>
      );
    } else {
      iconRun.forEach(el => result.push(el));
    }
    iconRun = [];
  };

  mapped.forEach(el => {
    if (el.type === 'img') iconRun.push(el);
    else { flushIconRun(); result.push(el); }
  });
  flushIconRun();

  return result;
}

const getAbility = (data, t) => {
  const abilitiesWithBackground = ["IfActivated", "GameEnd"]
  const style = {}
  const abilityTexts = {
    "IfActivated": t("IF ACTIVATED:"),
    "GameEnd": t("GAME END:"),
    "WhenPlayed": t("WHEN PLAYED:")
  }
  // The words that start the second box of an "if activated" ability. A
  // language's cards say them in the language's own words.
  const alsoIf = t("also, if")

  if (abilitiesWithBackground.includes(data.abilityType))
    style.backgroundImage = `url(${require(`../assets/backgrounds/${data.abilityType}.png`)})`

  if (data.abilityType === 'IfActivated' && data.ability?.includes(alsoIf)) {
    const alsoIfIdx = data.ability.indexOf(alsoIf);
    const costPart = data.ability.substring(0, alsoIfIdx).trim();
    const effectPart = data.ability.substring(alsoIfIdx);
    return <>
      <div className={`ability ${effectPart && "squished"}`} style={style}>
        <div className="ability-text bold">{abilityTexts[data.abilityType]}</div>
        {costPart && processAbilityText(costPart, t)}
      </div>
      <div className="ability also-if" style={style}>
        {processAbilityText(effectPart, t)}
      </div>
    </>
  }

  return <div className="ability" style={style}><div className="ability-text bold">{abilityTexts[data.abilityType]}</div> {data.ability && processAbilityText(data.ability, t)}</div>
}

const addGroupMarker = (data) => {
  if (data.group === "starter")
    return <>
      <div className="corner-overlay top-left"></div>
      <div className="corner-overlay bottom-right"></div>
    </>

  else
    return <></>

}


const measureFirstLineWidth = (element) => {
  if (!element) return 0;

  // Create a range to measure the text
  const range = document.createRange();
  const text = element.childNodes[0]; // Get the text node
  
  if (!text) return 0;

  // Find the index where the line breaks
  let low = 0;
  let high = text.length;
  let mid;
  
  while (low < high) {
    mid = Math.floor((low + high + 1) / 2);
    range.setStart(text, 0);
    range.setEnd(text, mid);
    const rects = range.getClientRects();
    
    // If we have more than one rect, we've gone too far
    if (rects.length > 1) {
      high = mid - 1;
    } else {
      low = mid;
    }
  }

  // Measure the final width
  range.setStart(text, 0);
  range.setEnd(text, low);
  const rects = range.getClientRects();
  
  return rects.length > 0 ? rects[0].width : 0;
};

// An ability's words in a language other than English can be too long for
// their place: a word wider than its box, or a text that makes the column
// taller than the card, which cuts off what does not fit. The column's
// words then take a smaller letter, a step at a time, until every piece of
// the column is inside its box and every box inside the column. English fits
// as it is, so nothing changes there.
const SMALLEST_LETTER = 0.6; // of the full size: about the letter of the card's description
const LETTER_STEP = 0.05;

const sticksOut = (column) => {
  const outside = (piece, box) =>
    piece.left < box.left - 0.5 || piece.right > box.right + 0.5 || piece.top < box.top - 0.5 || piece.bottom > box.bottom + 0.5;
  const whole = column.getBoundingClientRect();
  return [...column.querySelectorAll(".ability")].some((box) => {
    const edge = box.getBoundingClientRect();
    // The symbol for "all players" is placed at the column's foot, not in its box.
    const pieces = [...box.querySelectorAll(":not(.AllPlayers)")];
    // A word wider than its line makes its text wider than the text's own place.
    const tooWide = (piece) => piece.matches(".ability-text") && piece.scrollWidth > piece.clientWidth;
    return outside(edge, whole) || pieces.some((piece) => tooWide(piece) || outside(piece.getBoundingClientRect(), edge));
  });
};

// The symbol for "all players" stands at the column's foot, and the box that
// holds it in the column's middle. What a box holds ends where the room at its
// own foot begins. In a box with a line more than the English ones that is
// under the symbol's top: the box's last line lies under the symbol. A column
// marked with ROOM lets its box stand over the symbol's room (Card.scss).
const ROOM = "data-players-room";
const underPlayers = (box) => {
  const players = box.querySelector(".AllPlayers");
  return !!players && box.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom) > players.getBoundingClientRect().top + 0.5;
};

// The tags behind the card's name reach over the ability's column, and a
// tall column begins beside them: its first line, the heading, came to lie
// on a tag. What a part of the card holds: its pictures and the lines of its
// texts. A line is as high as its line height; the box a browser gives a
// line of letters is a little higher.
const thingsOf = (part) => {
  const things = [...part.querySelectorAll("img")].map((picture) => picture.getBoundingClientRect());
  const range = document.createRange();
  const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    const lineHeight = parseFloat(getComputedStyle(text.parentElement).lineHeight);
    // The whole text, by the two calls the title's measure above makes: the
    // stand-in for a Range in the unit tests, which have no layout, has no others.
    range.setStart(text, 0);
    range.setEnd(text, text.length);
    for (const line of range.getClientRects()) {
      const higher = lineHeight ? Math.max(0, line.height - lineHeight) / 2 : 0;
      things.push({ left: line.left, right: line.right, top: line.top + higher, bottom: line.bottom - higher });
    }
  }
  return things;
};
const across = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left);
const down = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
const meet = (a, b) => across(a, b) > 0.5 && down(a, b) > 0.5;

// What of the column lies on the name: nothing (null) where no line or
// symbol of it does. Else `lower`, how far the column would have to come
// down for each of them to stand under what it stands across from, and
// `aside`, how far the name would have to go left for each of its things to
// stand left of what it stands beside.
const overTheName = (column) => {
  const name = column.parentElement.querySelector(".name");
  const first = column.querySelector(".ability");
  if (!name || !first) return null;
  const named = thingsOf(name);
  // On most cards nothing of the name reaches over the column's first box.
  const box = first.getBoundingClientRect();
  if (named.every((other) => other.right <= box.left || other.bottom <= box.top)) return null;
  const things = thingsOf(column);
  if (!things.some((thing) => named.some((other) => meet(thing, other)))) return null;
  const over = { name, lower: 0, aside: 0 };
  for (const thing of things)
    for (const other of named) {
      if (across(thing, other) > 0.5) over.lower = Math.max(over.lower, other.bottom - thing.top);
      if (down(thing, other) > 0.5) over.aside = Math.max(over.aside, other.right - thing.left);
    }
  return over;
};

// A column that lies on the name comes clear of it without a smaller letter
// where the card has the room. First the column comes down: its boxes stand
// in the middle of its room, and the first one's margin (LOWER, Card.scss)
// sets them lower, so that the heading stands under the tags. Only as far as
// the column has room under its boxes, so that none is squeezed, and not
// where a line would come to lie on a mark at the card's foot. A column as
// tall as the card has no room under it. There the name gives way, with its
// tags and the latin name: it stands left of the card's middle (ASIDE), so
// that the tags end before the heading begins. Not where it would come onto
// what stands left of it: the cost, say, or the card's edge. A hundredth of
// the card's width stays free between the column and the name: a letter with
// a mark above it is higher than its line. And as much between a name that
// gave way and what stands left of it: it is not to end at the cost's edge.
// Says whether the column stands clear of the name now; where it does not,
// nothing has moved.
const LOWER = "--ability-lower";
const ASIDE = "--name-aside";
const hundredth = (px) => Math.ceil(px * 100) / 100;
const clearOfTheName = (column) => {
  const over = overTheName(column);
  if (!over) return true;
  const card = column.parentElement;
  const air = card.clientWidth / 100;
  // No look at the symbol for all players here. As the cards are drawn, a
  // box that reaches up to the tags also reaches under the symbol where it
  // stands in the column's middle: its column is marked with ROOM and does
  // not come this way (fitAbility). The tests of every entry hold that
  // nothing ends under the symbol.
  const comesDown = () => {
    const boxes = column.querySelectorAll(".ability");
    const under = column.getBoundingClientRect().bottom - boxes[boxes.length - 1].getBoundingClientRect().bottom;
    if (over.lower + air > under) return false;
    column.style.setProperty(LOWER, `${hundredth(over.lower + air)}px`);
    const marks = [...card.querySelectorAll(".expansion-logo, .corner-overlay.bottom-right")].map((mark) => mark.getBoundingClientRect());
    if (!marks.length || !thingsOf(column).some((thing) => marks.some((mark) => meet(thing, mark)))) return true;
    column.style.removeProperty(LOWER);
    return false;
  };
  const givesWay = () => {
    // What a line of the name may come up to on its left: the card's edge,
    // or a part of the card that stands left of it in its rows.
    const edge = card.getBoundingClientRect().left + card.clientLeft;
    const parts = [...card.children].filter((part) => part !== over.name && part !== column).map((part) => part.getBoundingClientRect());
    const beside = (line) => parts.filter((part) => down(line, part) > 0.5 && part.right <= line.left).map((part) => part.right);
    const room = Math.min(...thingsOf(over.name).map((line) => line.left - Math.max(edge, ...beside(line))));
    if (over.aside + 2 * air > room) return false;
    over.name.style.setProperty(ASIDE, `${hundredth(over.aside + air)}px`);
    return true;
  };
  return comesDown() || givesWay();
};

// A name can be too long for its place as well, in a language whose names
// are longer than the English ones. One of more than two lines sets the latin
// name down onto the fish's picture, which is drawn over it; a word wider
// than the name's place stands off the card's middle and can reach over the
// ability's column. Such a name takes a smaller letter, a step at a time and
// down to the smallest like an ability's words, until it is no taller than
// two lines of the full letter, which is as far down as an English name sets
// the latin name, and no word of it is wider than its place; a word that the
// smallest letter does not hold either is broken. The tags behind the name
// are as high as its letter (Card.scss), so they stay behind its first line.
// English names fit as they are in the site's own font, so nothing changes there.
const NAME_LETTER = "--name-letter";
const NAME_LONG_WORD = "--name-long-word";
const fitName = (title) => {
  title.style.removeProperty(NAME_LETTER);
  title.style.removeProperty(NAME_LONG_WORD);
  // The name's words stand before the tags; an entry without a name has none.
  const words = title.firstChild;
  if (words?.nodeType !== Node.TEXT_NODE) return;
  const range = document.createRange();
  range.setStart(words, 0);
  range.setEnd(words, words.length);
  // A line is as high as the letter (Card.scss).
  const twoLines = 2 * parseFloat(getComputedStyle(title).lineHeight);
  const tooWide = () => {
    const place = title.getBoundingClientRect();
    return [...range.getClientRects()].some((line) => line.left < place.left - 0.5 || line.right > place.right + 0.5);
  };
  const tooLong = () => tooWide() || title.getBoundingClientRect().height > twoLines + 0.5;
  let letter = 1;
  while (tooLong() && letter > SMALLEST_LETTER) {
    letter = Math.round((letter - LETTER_STEP) * 100) / 100;
    title.style.setProperty(NAME_LETTER, letter);
  }
  if (letter < 1 && tooWide()) title.style.setProperty(NAME_LONG_WORD, "anywhere");
};

const fitAbility = (column) => {
  // The name first: the column is fitted against its lines and its tags.
  const title = column.parentElement.querySelector(".title");
  if (title) fitName(title);
  column.style.removeProperty("--ability-letter");
  column.style.removeProperty("--ability-long-word");
  // The column and the name where they stand by themselves.
  column.style.removeProperty(LOWER);
  column.parentElement.querySelector(".name")?.style.removeProperty(ASIDE);
  // In the column's middle first: only a box that reaches under the symbol
  // there is moved, so a box that stands clear of it stays where it was.
  column.removeAttribute(ROOM);
  if ([...column.querySelectorAll(".ability")].some(underPlayers)) column.setAttribute(ROOM, "");
  // A box that stands over the symbol's room cannot come down, and stands
  // higher than in the column's middle: a column that lies on the name there
  // takes a smaller letter, as one does that the card has no room for.
  const fits = () => !sticksOut(column) && (column.hasAttribute(ROOM) ? !overTheName(column) : clearOfTheName(column));
  let letter = 1;
  while (!fits() && letter > SMALLEST_LETTER) {
    letter = Math.round((letter - LETTER_STEP) * 100) / 100;
    column.style.setProperty("--ability-letter", letter);
  }
  // A word that the smallest letter does not hold either is broken, so that
  // none of it is cut off; its column then comes clear of the name like any other.
  if (letter < 1 && sticksOut(column)) {
    column.style.setProperty("--ability-long-word", "anywhere");
    fits();
  }
};

// A font that comes late moves where a line breaks, so every column on the
// page is fitted again when a font has come. Each font says so by itself; the
// browser's own word for it, "loadingdone", waits until no font is on its way
// any more, and is listened for as well, for a font the page gets later.
const columns = new Set();
const fitAll = () => columns.forEach(fitAbility);
let watchingFonts = false;
const watchFonts = () => {
  if (watchingFonts || !document.fonts) return;
  watchingFonts = true;
  document.fonts.forEach((font) => font.loaded.then(fitAll, () => {}));
  document.fonts.addEventListener("loadingdone", fitAll);
};

const diveSiteNames = (t) => ({
  left: t("left (blue)"),
  middle: t("middle (purple)"),
  right: t("right (green)"),
});

// Forage fish are printed on the ocean mat: they have no cost, points or
// ability, so this panel replaces the ability column and says where they are.
const getForagePanel = (data, t) => (
  <div className="ability forage-panel">
    <div className="ability-text bold">{t("FORAGE FISH")}</div>
    <div className="ability-text">{t("Printed on the ocean mat")}</div>
    {data.diveSite && <div className="ability-text">{t("Dive site:")}<br />{diveSiteNames(t)[data.diveSite]}</div>}
    {data.startingToken === "egg" && <div className="ability-text starting-egg">
      <img src={FishEggIcon} alt={t("Egg")}></img>
      {t("Starting egg")}
    </div>}
  </div>
)

const Card = ({ data }) => {
  const t = useT();
  const isForage = data.group === "forage";
  const containerRef = useRef(null);
  const abilityRef = useRef(null);
  const [firstLineWidth, setFirstLineWidth] = useState(0);

  // Before the card is painted, and again when its width changes or a font
  // has come: both move where a line breaks. And when the tags behind the
  // name have found their place (firstLineWidth): the column is fitted
  // against them. A picture whose file has not come yet is no wider than
  // nothing: a tag behind the name, a symbol of the cost or of the ability.
  // The column is fitted again when such a picture gets its size, so that it
  // ends the same whichever file comes last.
  useLayoutEffect(() => {
    const column = abilityRef.current;
    const fit = () => fitAbility(column);
    fit();
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(column);
    for (const picture of column.parentElement.querySelectorAll("img")) if (!picture.complete) resizeObserver.observe(picture);
    columns.add(column);
    watchFonts();
    return () => {
      resizeObserver.disconnect();
      columns.delete(column);
    };
  }, [data, t, firstLineWidth]);

  useEffect(() => {
    const updateWidth = () => {
      const width = measureFirstLineWidth(containerRef.current);
      setFirstLineWidth(width);
    };

    // Initial measurement
    updateWidth();

    // Add resize observer to handle window/container size changes
    const resizeObserver = new ResizeObserver(updateWidth);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className={`card ${isForage ? "forage" : ""}`} style={{ backgroundImage: `url(${getCardBackground(data)})` }}>
      {/* The name, the ability and the description carry what the card's
          note about its translation needs of them (src/i18n/provenance.mjs):
          nothing, on a card that has no note. */}
      <div className="name">
        <div className="title" ref={containerRef} {...textMarks(data, "name")}>
          {data.name}
          <div className="text-icon-container" style={{left: `calc(50cqw + 0.5 * ${firstLineWidth}px)`}}>
            {getNameIcons(data, t)}
          </div>
        </div>
        <div className="latin">{data.latin}</div>
      </div>
      {!isForage && <div className="cost">{getCostIcons(data, t)}</div>}
      <div className={`zones ${getZoneClass(data)}`}>{getZoneIcons(data, t)}</div>
      {!isForage && <div className="points">
        {data.points}
        <img src={WaveIcon} alt={t("points")}></img>
      </div>}
      <div className="length">{t("{length} cm", { length: data.length })}
        {getLengthIcon(data.length, t)}
      </div>
      <div className="ability-container" ref={abilityRef} {...(isForage ? null : textMarks(data, "ability"))}>
        {isForage ? getForagePanel(data, t) : getAbility(data, lookupFor(data, "ability", t))}
      </div>
      {!isForage && <img className="silhouette" src={require(`../assets/silhouettes/${data.id}.webp`)} alt={t("Fish silhouette")}></img>}
      {data.expansion === 'sr' && <img className="expansion-logo" src={require('../assets/icons/SRLogo.svg').default} alt={t("S&R")}></img>}
      <div className="description" {...textMarks(data, "description")}>
        {data.description}
      </div>
      {addGroupMarker(data)}
    </div>
  );
};
export default Card;
