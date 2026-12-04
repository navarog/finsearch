// How far a text stands out from the ground under it, read from the page as
// the browser has laid it out. Used by readable-text.spec.mjs. The same file
// in wyrmsearch, finsearch and expeditions.
//
// The measure is the contrast ratio of WCAG 2 ("Contrast (Minimum)"): 4.5:1,
// or 3:1 for large text (24 px, or 18.66 px bold). A control that cannot be
// used has no line there, so texts in a disabled control are reported with
// `disabled: true` and left to the caller.
import { expect } from "@playwright/test";

/**
 * Runs in the page. Returns a row for every element under `root` (or `root`
 * itself) that shows text of its own: the text's colour and its ground's as
 * they come out on screen, the ratio, the size and weight of the type and the
 * line it has to reach. A field gives a row for what it shows, its text or
 * its placeholder.
 */
export function textsIn(root) {
  const parse = (colour) => {
    const m = /rgba?\(([^)]+)\)/.exec(colour);
    if (!m) return null;
    const p = m[1].split(/[,/\s]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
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
  // gradient on the way cannot be read as a colour: `picture` says so.
  function onScreen(el, textColour) {
    const chain = [];
    for (let e = el; e; e = e.parentElement) chain.unshift(e);
    let picture = false;
    const paint = (i, behind) => {
      const style = getComputedStyle(chain[i]);
      let inside = behind;
      const background = parse(style.backgroundColor);
      if (background && background.a > 0) inside = over(background, inside);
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
    return { ...paint(0, { r: 255, g: 255, b: 255, a: 1 }), picture };
  }

  const shown = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const rows = [];
  const add = (el, text, kind, colour) => {
    // Text without any colour is not on screen (finsearch draws the field's
    // text in a layer above the field).
    if (!colour || colour.a === 0) return null;
    const style = getComputedStyle(el);
    const { ground, text: textOnScreen, picture } = onScreen(el, colour);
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
      colour: hex(textOnScreen),
      ground: hex(ground),
      ratio: Math.round(ratio(textOnScreen, ground) * 100) / 100,
      size: Math.round(size * 100) / 100,
      weight,
      line: size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5,
      disabled: !!el.closest("button:disabled, input:disabled, [aria-disabled='true']"),
      picture,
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
    const row = add(el, text, "text", parse(getComputedStyle(el).color));
    if (row) byElement.set(el, row);
  }

  const fields = [...root.querySelectorAll("input, textarea")];
  if (root.matches("input, textarea")) fields.push(root);
  for (const field of fields) {
    if (["checkbox", "radio", "hidden"].includes(field.type) || !shown(field)) continue;
    if (field.value) {
      add(field, field.value, "field text", parse(getComputedStyle(field).color));
    } else if (field.placeholder) {
      const style = getComputedStyle(field, "::placeholder");
      const colour = parse(style.color);
      if (colour) add(field, field.placeholder, "placeholder", { ...colour, a: colour.a * Number(style.opacity) });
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
 */
export async function steadyTexts(locator) {
  const page = locator.page();
  let last = null;
  for (let i = 0; i < 20; i++) {
    const rows = await locator.evaluate(textsIn);
    await page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
    });
    const now = JSON.stringify(rows);
    if (now === last) return rows;
    last = now;
  }
  throw new Error("the colours under " + locator + " did not come to rest");
}

const say = (row) =>
  `"${row.text}" (${row.kind}, ${row.element}): ${row.colour} on ${row.ground} is ${row.ratio}:1 at ${row.size} px, the line is ${row.line}:1`;

/**
 * Asserts that every text under `locator` that can be used reaches its line.
 * Returns the rows, so that a test can also say which texts it expects to
 * have met.
 */
export async function expectReadable(locator, where) {
  const rows = await steadyTexts(locator);
  const live = rows.filter((row) => !row.disabled);
  expect(live.filter((row) => row.picture).map(say), `${where}: texts on a picture or gradient, which colours alone cannot measure`).toEqual([]);
  expect(live.filter((row) => row.ratio < row.line).map(say), `${where}: texts under their line`).toEqual([]);
  return rows;
}
