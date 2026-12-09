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

// A box that stands over the symbol's room stands higher than in the column's
// middle, and a tall one comes up beside the card's name: its first line would
// lie on the tags that stand behind the name, or on a long latin name. The
// words of such a column take a smaller letter too. A line is as high as its
// line height; the box a browser gives a line of letters is a little higher.
const thingsOf = (part) => {
  const things = [...part.querySelectorAll("img")].map((picture) => picture.getBoundingClientRect());
  const range = document.createRange();
  const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    const lineHeight = parseFloat(getComputedStyle(text.parentElement).lineHeight);
    range.selectNodeContents(text);
    for (const line of range.getClientRects()) {
      const higher = lineHeight ? Math.max(0, line.height - lineHeight) / 2 : 0;
      things.push({ left: line.left, right: line.right, top: line.top + higher, bottom: line.bottom - higher });
    }
  }
  return things;
};
const onTheName = (column) => {
  const name = column.parentElement.querySelector(".name");
  if (!name || !column.hasAttribute(ROOM)) return false;
  const named = thingsOf(name);
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  return thingsOf(column).some((thing) => named.some((other) => meet(thing, other)));
};

const fitAbility = (column) => {
  column.style.removeProperty("--ability-letter");
  column.style.removeProperty("--ability-long-word");
  // In the column's middle first: only a box that reaches under the symbol
  // there is moved, so a box that stands clear of it stays where it was.
  column.removeAttribute(ROOM);
  if ([...column.querySelectorAll(".ability")].some(underPlayers)) column.setAttribute(ROOM, "");
  let letter = 1;
  while ((sticksOut(column) || onTheName(column)) && letter > SMALLEST_LETTER) {
    letter = Math.round((letter - LETTER_STEP) * 100) / 100;
    column.style.setProperty("--ability-letter", letter);
  }
  // A word that the smallest letter does not hold either is broken, so that
  // none of it is cut off.
  if (letter < 1 && sticksOut(column)) column.style.setProperty("--ability-long-word", "anywhere");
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
  // name have found their place (firstLineWidth): a box that stands over the
  // players symbol's room is fitted against them.
  useLayoutEffect(() => {
    const column = abilityRef.current;
    const fit = () => fitAbility(column);
    fit();
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(column);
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
