// The label of the empty search field, which says what the field searches:
// whole in every language the site has, from 320 px wide to a desk. A label
// longer than its field ends in "…", and the field is as wide as the count
// chips leave it; so in a narrow window the site gives the field a line of
// its own, with the chips under it, and in a wider one a panel wide enough
// for the label beside them (src/search/Search.css or Search.scss).
//
// Read in English and in every language of languages.site.mjs, not in the
// tests' made-up language: in its wide letters a label is longer than a
// phone's window, whatever the stylesheet does.
//
// Runs at 1280x800 and 390x844, with a mouse and with a finger, under which
// the chips are larger; each test makes the window each of the widths below
// in turn. The same file in wyrmsearch, finsearch and expeditions.
import { isDeepStrictEqual } from "node:util";
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import ships from "./languages.site.mjs";

// The widths of phones, both sides of every line that a stylesheet of the
// three sites draws for the header (at 360, 390, 481, 600, 700, 750 and
// 800 px), and tablets and small desks up to a desk: from 700 or 750 px a
// site draws the panel narrower than the window, and the field beside the
// chips with it.
const WIDTHS = [320, 340, 359, 360, 375, 389, 390, 412, 430, 480, 481, 599, 600, 699, 700, 749, 750, 768, 799, 800, 820, 900, 1000, 1024, 1100, 1200, 1280];

/** The header of the search panel, once the page has been drawn again: of
 * the label the lines it takes, how many px of its words are not shown,
 * whether it ends in "…" and what it lies on; the parts that are not what
 * lies at their own middle (the field, a chip, the arrow), where a press
 * would miss them; and whether the page scrolls sideways. */
const header = (page) =>
  page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const head = document.querySelector("#panel1-header");
    const label = head.querySelector(".search-summary label");
    const input = head.querySelector(".search-summary input");
    const arrow = head.querySelector(".MuiAccordionSummary-expandIconWrapper");
    const chips = [...head.querySelectorAll(".kind-chip")];
    // A window that has just changed its width can set the label moving (a
    // site may animate what it changes there): it is read where it comes to
    // rest.
    await Promise.all(label.getAnimations().map((moving) => moving.finished.catch(() => {})));
    const words = document.createRange();
    words.selectNodeContents(label);
    const lines = [...words.getClientRects()].filter((line) => line.width > 0);

    // What is shown of the words: what is inside the window and inside
    // every box round them that hides what reaches out of it.
    const room = { left: 0, right: window.innerWidth, top: -Infinity, bottom: Infinity };
    for (let part = label; part && part !== document.documentElement; part = part.parentElement) {
      const style = getComputedStyle(part);
      const box = part.getBoundingClientRect();
      if (style.overflowX !== "visible") [room.left, room.right] = [Math.max(room.left, box.left), Math.min(room.right, box.right)];
      if (style.overflowY !== "visible") [room.top, room.bottom] = [Math.max(room.top, box.top), Math.min(room.bottom, box.bottom)];
    }
    const notShown = Math.max(
      0,
      ...lines.map((line) => Math.max(line.right - room.right, room.left - line.left, line.bottom - room.bottom, room.top - line.top))
    );
    const shown = lines
      .map((line) => ({
        left: Math.max(line.left, room.left),
        right: Math.min(line.right, room.right),
        top: Math.max(line.top, room.top),
        bottom: Math.min(line.bottom, room.bottom),
      }))
      .filter((line) => line.right > line.left && line.bottom > line.top);

    // What the shown words lie on, or under.
    const meet = (line, part) => {
      const box = part.getBoundingClientRect();
      return Math.min(line.right, box.right) - Math.max(line.left, box.left) > 0.5 && Math.min(line.bottom, box.bottom) - Math.max(line.top, box.top) > 0.5;
    };
    const around = [...chips.map((chip, i) => [`chip ${i + 1}`, chip]), ["the arrow", arrow], ...[...head.querySelectorAll(".kinds-shown.on")].map((line) => ["the line under the chips", line])];
    const liesOn = around.filter(([, part]) => shown.some((line) => meet(line, part))).map(([name]) => name);
    const frame = head.getBoundingClientRect();
    if (shown.some((line) => line.left < frame.left || line.right > frame.right || line.top < frame.top || line.bottom > frame.bottom)) liesOn.push("what is outside the header");
    const onTop = (x, y) => document.elementFromPoint(x, y);
    // The label is the field's own: on top of the field it is the field.
    const theField = (part) => part === input || part === label || label.contains(part);
    if (shown.some((line) => !theField(onTop((line.left + line.right) / 2, (line.top + line.bottom) / 2)))) liesOn.push("something that covers it");

    const middle = (part) => {
      const box = part.getBoundingClientRect();
      return onTop(box.left + box.width / 2, box.top + box.height / 2);
    };
    const notAtItsMiddle = [
      ...(theField(middle(input)) ? [] : ["the field"]),
      ...chips.flatMap((chip, i) => (chip.contains(middle(chip)) ? [] : [`chip ${i + 1}`])),
      ...(arrow.contains(middle(arrow)) ? [] : ["the arrow"]),
    ];

    const style = getComputedStyle(label);
    return {
      lines: new Set(lines.map((line) => Math.round(line.top))).size,
      notShown: Math.round(notShown * 100) / 100,
      endsInDots: style.textOverflow === "ellipsis" && style.overflowX !== "visible" && label.scrollWidth > label.clientWidth,
      liesOn,
      notAtItsMiddle,
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

const WHOLE = { lines: 1, notShown: 0, endsInDots: false, liesOn: [], notAtItsMiddle: [], sideways: false };

for (const language of [null, ...ships.languages.map((entry) => entry.code)]) {
  test(`the label of the empty search field is whole from 320 px wide to a desk, in ${language ? `the language ${language}` : "English"}`, async ({ page }) => {
    await page.goto(language ? `./?lang=${language}` : "./");
    // The language's own tag may say more than its code (sr-Latn, pt-BR).
    await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${language || "en"}`, "i"));
    await expect(page.locator(".cards-container > *").first()).toBeVisible();
    await pageAtRest(page);
    await page.evaluate(() => document.fonts.ready);
    const label = page.locator("#panel1-header .search-summary label");
    await expect(label).not.toBeEmpty();
    await expect(label).toHaveAttribute("data-shrink", "false");

    const { height } = page.viewportSize();
    const seen = {};
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height });
      seen[`${width} px`] = await header(page);
    }
    // Every width at once: a failure shows each width at which something
    // was wrong, by name, with what was read there.
    const wrong = Object.entries(seen).filter(([, read]) => !isDeepStrictEqual(read, WHOLE));
    expect(Object.fromEntries(wrong)).toEqual({});
    expectHealthyPage(page);
  });
}
