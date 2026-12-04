// How far a text stands out from the ground under it, read from the page as
// the browser has laid it out. Used by readable-text.spec.mjs. The same file
// in wyrmsearch, finsearch and expeditions.
//
// The measure is the contrast ratio of WCAG 2 ("Contrast (Minimum)"): 4.5:1,
// or 3:1 for large text (24 px, or 18.66 px bold). A control that cannot be
// used has no line there, so texts in a disabled control are reported with
// `disabled: true` and left to the caller.
//
// What the reading cannot judge it says, and expectReadable fails on it: a
// text over a background picture or gradient (`picture`), and a colour written
// in a way it does not read (`unread`). It reads rgb(), rgba() and
// color(srgb ...), which is what the browser makes of hex colours, names and
// color-mix(in srgb, ...); oklch(), lab() and the like it does not.
//
// Known limits:
// - A ground painted by a layer that is not an ancestor of the text (a sibling
//   laid under it) is not seen.
// - The browser keeps opacity in 8 bits and may paint a see-through ground one
//   step of 255 away from what is worked out here. The grey behind the search
//   field in use is worked out as #d8d8d4 and painted as #d7d8d3, which makes
//   4.58:1 of a ratio worked out as 4.61:1. Leave that much room over the line.
// - An animation that has no end, or that goes on for more than a few seconds,
//   is not waited for (see steadyTexts): what it moves is read as it is then.
import { expect } from "@playwright/test";

/**
 * Runs in the page. Returns a row for every element under `root` (or `root`
 * itself) that shows text of its own: the text's colour and its ground's as
 * they come out on screen, the ratio, the size and weight of the type and the
 * line it has to reach. A field gives a row for what it shows, its text or
 * its placeholder. A row whose colour or ground could not be read has that
 * colour, as the browser gives it, in `unread`, and no ratio.
 */
export function textsIn(root) {
  // A computed colour as { r, g, b, a }, or null when it is written in a way
  // this does not read.
  const parse = (colour) => {
    const m = /^rgba?\(([^)]+)\)$/.exec(colour) || /^color\(srgb ([^)]+)\)$/.exec(colour);
    if (!m) return null;
    const p = m[1].split(/[,/\s]+/).filter(Boolean).map(Number);
    if (p.length < 3 || p.length > 4 || p.some(Number.isNaN)) return null;
    const scale = colour.startsWith("color(") ? 255 : 1;
    const channel = (v) => Math.min(255, Math.max(0, v * scale));
    return { r: channel(p[0]), g: channel(p[1]), b: channel(p[2]), a: p.length > 3 ? p[3] : 1 };
  };
  // `top` painted over `under`, and a whole layer shown at `opacity`.
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const faded = (layer, behind, opacity) => over({ ...layer, a: opacity }, behind);
  const luminance = ({ r, g, b }) => {
    const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const ratio = (a, b) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  };
  const hex = ({ r, g, b }) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

  // From <html> down to the element: each ancestor paints its background
  // colour over what is behind it, and one with an opacity is mixed, text
  // and ground together, with what is behind it. A background picture or
  // gradient on the way cannot be read as a colour: `picture` says so. A
  // background colour that cannot be read is given back as `unread`.
  function onScreen(el, textColour) {
    const chain = [];
    for (let e = el; e; e = e.parentElement) chain.unshift(e);
    let picture = false;
    let unread = null;
    const paint = (i, behind) => {
      const style = getComputedStyle(chain[i]);
      let inside = behind;
      const background = parse(style.backgroundColor);
      if (!background) unread = unread || style.backgroundColor;
      else if (background.a > 0) inside = over(background, inside);
      if (style.backgroundImage !== "none") picture = true;
      let { ground, text } =
        i === chain.length - 1 ? { ground: inside, text: over(textColour, inside) } : paint(i + 1, inside);
      const opacity = Number(style.opacity);
      if (opacity < 1) {
        ground = faded(ground, behind, opacity);
        text = faded(text, behind, opacity);
      }
      return { ground, text };
    };
    return { ...paint(0, { r: 255, g: 255, b: 255, a: 1 }), picture, unread };
  }

  // The colour the letters are painted in: the fill colour where one is set
  // (Material UI sets one on a field that cannot be used), else the colour.
  const ink = (style) => {
    const fill = style.webkitTextFillColor;
    return !fill || fill === "currentcolor" ? style.color : fill;
  };

  const shown = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const rows = [];
  const add = (el, text, kind, written, opacity = 1) => {
    const parsed = parse(written);
    const colour = parsed && { ...parsed, a: parsed.a * opacity };
    // Text without any colour is not on screen (finsearch draws the field's
    // text in a layer above the field). A colour that cannot be read is
    // another matter: the row says so, in `unread`.
    if (colour && colour.a === 0) return null;
    const style = getComputedStyle(el);
    const { ground, text: textOnScreen, picture, unread: groundUnread } = onScreen(el, colour || { r: 0, g: 0, b: 0, a: 1 });
    const unread = colour ? groundUnread : written;
    // A raised label is drawn smaller than its font size, by a transform.
    let scale = 1;
    for (let e = el; e; e = e.parentElement) {
      const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(e).transform);
      if (m) scale *= Math.abs(Number(m[1].split(",")[3]));
    }
    const size = parseFloat(style.fontSize) * scale;
    const weight = Number(style.fontWeight) || 400;
    const row = {
      text: text.slice(0, 50),
      kind,
      element: [el.tagName.toLowerCase(), ...[...el.classList].filter((c) => !c.startsWith("css-")).slice(0, 3)].join("."),
      colour: unread ? null : hex(textOnScreen),
      ground: unread ? null : hex(ground),
      ratio: unread ? null : Math.round(ratio(textOnScreen, ground) * 100) / 100,
      size: Math.round(size * 100) / 100,
      weight,
      line: size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5,
      disabled: !!el.closest("button:disabled, input:disabled, [aria-disabled='true']"),
      picture,
      unread,
    };
    rows.push(row);
    return row;
  };

  const byElement = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.replace(/\s+/g, " ").trim();
    const el = node.parentElement;
    if (!text || !el || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (![...range.getClientRects()].some((r) => r.width > 0 && r.height > 0)) continue;
    const known = byElement.get(el);
    if (known) {
      known.text = (known.text + " " + text).slice(0, 50);
      continue;
    }
    const row = add(el, text, "text", ink(getComputedStyle(el)));
    if (row) byElement.set(el, row);
  }

  const fields = [...root.querySelectorAll("input, textarea")];
  if (root.matches("input, textarea")) fields.push(root);
  for (const field of fields) {
    if (["checkbox", "radio", "hidden"].includes(field.type) || !shown(field)) continue;
    if (field.value) {
      add(field, field.value, "field text", ink(getComputedStyle(field)));
    } else if (field.placeholder) {
      const style = getComputedStyle(field, "::placeholder");
      add(field, field.placeholder, "placeholder", ink(style), Number(style.opacity));
    }
  }
  return rows;
}

/**
 * The texts under `locator`, once the page has stopped changing colour. A
 * press or a pointer starts colour transitions (the label, the header behind
 * the field, a button under the pointer), and a reading taken half-way is
 * neither the old colour nor the new one: read, wait for whatever is running
 * to end, and read again until two readings agree.
 *
 * Only an animation that ends within five seconds is waited for. One without
 * an end (a spinner, the ripple of a Material UI control that has the
 * keyboard's focus), one that is paused and one that goes on for longer would
 * hold the reading until the test runs out of time. If the readings never
 * agree, the error names what was still running.
 */
export async function steadyTexts(locator) {
  const page = locator.page();
  let last = null;
  let running = [];
  for (let i = 0; i < 20; i++) {
    const rows = await locator.evaluate(textsIn);
    running = await page.evaluate(async (soon) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const animations = document.getAnimations().filter((a) => a.playState === "running" || a.playState === "paused");
      const endsSoon = (a) => {
        const end = a.effect ? Number(a.effect.getComputedTiming().endTime) : Infinity;
        return a.playState === "running" && end - Number(a.currentTime || 0) <= soon;
      };
      const waited = animations.filter(endsSoon);
      await Promise.all(waited.map((a) => a.finished.catch(() => {})));
      return animations
        .filter((a) => !waited.includes(a))
        .map((a) => a.animationName || a.transitionProperty || a.id || "an animation without a name");
    }, 5000);
    const now = JSON.stringify(rows);
    if (now === last) return rows;
    last = now;
  }
  const names = [...new Set(running)].join(", ");
  throw new Error(`the texts under ${locator} did not come to rest` + (names ? `; still running: ${names}` : ""));
}

const say = (row) =>
  row.unread
    ? `"${row.text}" (${row.kind}, ${row.element}): the colour ${row.unread} is written in a way this check does not read`
    : `"${row.text}" (${row.kind}, ${row.element}): ${row.colour} on ${row.ground} is ${row.ratio}:1 at ${row.size} px, the line is ${row.line}:1`;

/**
 * Asserts that every text under `locator` that can be used reaches its line,
 * and that there is none the reading cannot judge. Returns the rows, so that
 * a test can also say which texts it expects to have met.
 */
export async function expectReadable(locator, where) {
  const rows = await steadyTexts(locator);
  const live = rows.filter((row) => !row.disabled);
  expect(live.filter((row) => row.unread).map(say), `${where}: texts whose colour or ground the check cannot read`).toEqual([]);
  expect(live.filter((row) => row.picture).map(say), `${where}: texts on a picture or gradient, which colours alone cannot measure`).toEqual([]);
  expect(live.filter((row) => !row.unread && row.ratio < row.line).map(say), `${where}: texts under their line`).toEqual([]);
  return rows;
}
