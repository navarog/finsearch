// The note beside each ruling in the rulings dialog (src/rulings/RulingItem.jsx),
// in the production build. Runs at 1280x800 and 390x844; see
// playwright.config.mjs.
//
// - Every ruling has a small ⓘ beside its text. The pointer resting on it,
//   the keyboard reaching it, a click or a tap shows a box that says the
//   text is a summary of the publisher's answer, drafted with a language
//   model, and holds the ruling's own source links.
// - The box stays inside the window and covers neither the text it belongs
//   to nor the links under it: on a touch screen and on a narrow window it
//   stands in the list, between the two; on a wide window with a mouse it
//   floats under its ruling or above it. Escape closes it and leaves the
//   dialog open.
// - A finger gets 44 by 44 px for the ⓘ, clear of the next one and of every
//   link, also on a first visit with the analytics question on the page.
// - No link is followed and nothing is asked of another host: every request
//   that is not for the site's own files is stopped, and counted.
//
// The same file in wyrmsearch and finsearch (test/ruling-note.test.mjs pins
// its checksum): what differs between the sites is read from their data.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import { expectReadable } from "./contrast.mjs";
import { CODE, languageFile, madeUp, rulingTexts, speak } from "./made-up-language.mjs";

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const SITE = json("package.json").name;
const CARDS = json("src/assets/cards.json");
const RULINGS = json("src/assets/rulings.json");
const rulingsOf = (card) => RULINGS[card.id];

// The cards whose dialog is named by the card's own name and nothing more.
const NAMED = CARDS.filter((card) => card.name && card.group !== "forage" && rulingsOf(card));
const most = (score) => NAMED.reduce((best, card) => (score(card) > score(best) ? card : best));
// The most rulings, the most sources under one ruling, the longest text, the least of all three, and the shortest text.
const MOST = most((card) => rulingsOf(card).length);
const SOURCES = most((card) => Math.max(...rulingsOf(card).map((ruling) => ruling.sources.length)));
const LONG = most((card) => Math.max(...rulingsOf(card).map((ruling) => ruling.text.length)));
const ONE = NAMED.find((card) => rulingsOf(card).length === 1 && rulingsOf(card)[0].sources.length === 1);
const SHORT = most((card) => -Math.min(...rulingsOf(card).map((ruling) => ruling.text.length)));
const CHOSEN = [...new Set([MOST, SOURCES, LONG, ONE, SHORT])];

const sentences = (sources) =>
  sources === 1
    ? ["This text is a summary of Stonemaier Games' answer, drafted with a language model.", "The answer itself is at the source:"]
    : ["This text is a summary of Stonemaier Games' answers, drafted with a language model.", "The answers themselves are at the sources:"];
const nameOfMark = (number, count) => (count > 1 ? `About this summary (ruling ${number} of ${count})` : "About this summary");
const sourceLine = (source, index, label = "Source", numbered = "Source {number}") =>
  `${index === 0 ? label : numbered.replace("{number}", index + 1)}: ${source.author}${source.date ? `, ${source.date}` : ""}`;

const dialog = (page) => page.getByRole("dialog");
const items = (page) => dialog(page).locator(".rulings-list > li");
const marks = (page) => dialog(page).locator(".ruling-note-mark");
const boxes = (page) => dialog(page).locator(".ruling-note");
const question = (page) => page.locator(".consent-banner");

// Nothing but the site's own files is asked for. A link of a note goes to
// the publisher's site; the tests look at where it points and never follow it.
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  context.elsewhere = [];
  await context.route(
    (address) => address.origin !== origin,
    (route) => {
      context.elsewhere.push(route.request().url());
      return route.abort();
    }
  );
});

test.afterEach(async ({ context }) => {
  expect(context.elsewhere, "requests to another host").toEqual([]);
  expect(context.pages().length, "windows that were opened").toBe(1);
});

/** Waits until something has stopped moving: a dialog opens with a short movement. */
async function still(locator) {
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await locator.boundingBox());
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [150] })
    .toBe(true);
}

/** Opens the rulings dialog of `card`, from a list that shows the cards found by its name. */
async function openRulings(page, card, address = `./?find=${encodeURIComponent(card.name)}`, label = null) {
  await page.goto(address);
  const count = rulingsOf(card).length;
  const badge = page.getByRole("button", { name: label || `${count} ruling${count === 1 ? "" : "s"} for ${card.name}`, exact: true });
  await expect(badge).toHaveCount(1);
  await pageAtRest(page);
  await badge.click();
  await expect(dialog(page)).toBeVisible();
  await still(dialog(page));
  await expect(items(page)).toHaveCount(count);
}

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (box, window, edge = 0) =>
  box.x >= edge && box.y >= edge && box.x + box.width <= window.width - edge && box.y + box.height <= window.height - edge;

/** Whether `locator`'s element is what lies on top at a point of the window. */
const isAt = (locator, x, y) =>
  locator.evaluate((element, [px, py]) => {
    const top = document.elementFromPoint(px, py);
    return element === top || element.contains(top);
  }, [x, y]);

/** Presses `locator` at its middle, where it has to be what lies on top: with a finger where the window has one. */
async function hit(page, locator, hasTouch, what) {
  const box = await locator.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  expect(await isAt(locator, x, y), `${what} is what lies at its own middle (${Math.round(x)}, ${Math.round(y)})`).toBe(true);
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

/** The area that takes a press for an ⓘ: its ::after. */
const pressArea = (mark) =>
  mark.evaluate((element) => {
    const after = getComputedStyle(element, "::after");
    const own = element.getBoundingClientRect();
    return { x: own.x + parseFloat(after.left), y: own.y + parseFloat(after.top), width: parseFloat(after.width), height: parseFloat(after.height) };
  });

/** A finger gets the larger press area, and the note stands in the list: on a narrow window, and wherever the browser says the pointer is coarse. */
const forFinger = (page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches || window.innerWidth < 700);

/**
 * The open box of the ruling at `index`: where it stands, against its ruling
 * and the window. In the list where a finger is at work, floating else;
 * either way inside the window and over neither the ruling's text nor its links.
 */
async function expectPlaced(page, index, { clearOfRuling = true, wholeInWindow = true } = {}) {
  const box = boxes(page);
  await expect(box).toHaveCount(1);
  const item = items(page).nth(index);
  await expect(item.locator(".ruling-note")).toBeVisible();
  await still(box);
  const inPlace = await forFinger(page);
  await expect(box).toHaveClass(inPlace ? /\bruling-note-in-place\b/ : /\bruling-note-floating\b/);
  const place = await box.boundingBox();
  const window = page.viewportSize();
  if (wholeInWindow) expect(inside(place, window), `the box of ruling ${index + 1} is inside the window: ${JSON.stringify(place)}`).toBe(true);
  expect(place.x).toBeGreaterThanOrEqual(0);
  expect(place.x + place.width).toBeLessThanOrEqual(window.width);
  expect(place.width).toBeLessThanOrEqual(window.width - 16);
  if (!clearOfRuling) return place;
  // Neither over the text it belongs to nor over the links under it.
  const text = await item.locator("p").first().boundingBox();
  expect(overlaps(place, text), `the box of ruling ${index + 1} lies over its text`).toBe(false);
  const links = [];
  for (const link of await item.locator(".rulings-sources a").all()) links.push(await link.boundingBox());
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) expect(overlaps(place, link), `the box of ruling ${index + 1} lies over a link of its ruling`).toBe(false);
  if (inPlace) {
    // In the list: under the text, above the links, inside the dialog, and clear of the ⓘ's press area.
    const paper = await dialog(page).boundingBox();
    expect(place.y).toBeGreaterThanOrEqual(text.y + text.height);
    expect(place.y + place.height).toBeLessThanOrEqual(Math.min(...links.map((link) => link.y)));
    expect(place.x).toBeGreaterThanOrEqual(paper.x);
    expect(place.x + place.width).toBeLessThanOrEqual(paper.x + paper.width);
    expect(overlaps(place, await pressArea(item.locator(".ruling-note-mark")))).toBe(false);
  } else {
    // Floating: off the whole ruling.
    expect(overlaps(place, await item.boundingBox()), `the box of ruling ${index + 1} lies over its ruling`).toBe(false);
  }
  return place;
}

test("every ruling has its ⓘ beside its text, and its source links stand under it as before", async ({ page }) => {
  expect(CHOSEN.length).toBeGreaterThan(1);
  let oneLine = 0;
  for (const card of CHOSEN) {
    const rulings = rulingsOf(card);
    await openRulings(page, card);
    await expect(marks(page)).toHaveCount(rulings.length);
    await expect(boxes(page)).toHaveCount(0);
    const paper = await dialog(page).boundingBox();
    for (const [index, ruling] of rulings.entries()) {
      const item = items(page).nth(index);
      const mark = item.locator(".ruling-note-mark");
      // A button with a name, shut.
      await expect(item.getByRole("button", { name: nameOfMark(index + 1, rulings.length), exact: true })).toHaveCount(1);
      await expect(mark).toHaveAttribute("aria-expanded", "false");
      // Beside the text: to its right, level with its first line, inside the dialog.
      const text = item.locator("p").first();
      await expect(text).toHaveText(ruling.text);
      const [textBox, markBox] = [await text.boundingBox(), await mark.boundingBox()];
      const line = await text.evaluate((p) => {
        const range = document.createRange();
        range.selectNodeContents(p);
        return range.getClientRects()[0].height;
      });
      expect(markBox.x, `${card.name}, ruling ${index + 1}`).toBeGreaterThanOrEqual(textBox.x + textBox.width);
      expect(markBox.y + markBox.height / 2).toBeGreaterThan(textBox.y);
      expect(markBox.y + markBox.height / 2).toBeLessThan(textBox.y + line);
      expect(markBox.x).toBeGreaterThan(paper.x);
      expect(markBox.x + markBox.width).toBeLessThan(paper.x + paper.width);
      // Small: no larger than a line and a bit.
      expect(markBox.width).toBeLessThanOrEqual(22);
      expect(markBox.height).toBeLessThanOrEqual(22);
      // The links under the ruling: the same lines, to the same addresses, as high as before.
      const links = item.locator(".rulings-sources a");
      await expect(links).toHaveText(ruling.sources.map((source, i) => sourceLine(source, i)));
      for (const [i, source] of ruling.sources.entries()) {
        await expect(links.nth(i)).toHaveAttribute("href", source.url);
        await expect(links.nth(i)).toHaveAttribute("target", "_blank");
        await expect(links.nth(i)).toHaveAttribute("rel", "noopener noreferrer");
        expect((await links.nth(i).boundingBox()).height).toBeGreaterThanOrEqual(24);
      }
      // They have the ruling's whole width, as before there was a note: the
      // ⓘ's column is beside the text only. So they begin below what takes
      // a press for the ⓘ, also under a text of one line.
      const [whole, sources, area] = [await item.boundingBox(), await item.locator(".rulings-sources").boundingBox(), await pressArea(mark)];
      expect(sources.width, `${card.name}, ruling ${index + 1}`).toBeCloseTo(whole.width, 0);
      expect(sources.y, `${card.name}, ruling ${index + 1}`).toBeGreaterThanOrEqual(area.y + area.height);
      if (textBox.height < 1.5 * line) oneLine += 1;
    }
    // The page behind the dialog did not get wider than the window.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    await pageAtRest(page);
  }
  // On the wide window the shortest text is one line: the check of the links' place is of something.
  if (!(await forFinger(page))) expect(oneLine).toBeGreaterThan(0);
  expectHealthyPage(page);
});

test("a press on the ⓘ shows the box inside the window, clear of its own text and links, with the ruling's links in it", async ({ page, hasTouch }) => {
  test.setTimeout(120_000);
  for (const card of CHOSEN) {
    const rulings = rulingsOf(card);
    await openRulings(page, card);
    const finger = await forFinger(page);
    for (const [index, ruling] of rulings.entries()) {
      const item = items(page).nth(index);
      const mark = item.locator(".ruling-note-mark");
      await mark.scrollIntoViewIfNeeded();
      await hit(page, mark, hasTouch, `the ⓘ of ruling ${index + 1} of ${card.name}`);
      await expect(mark).toHaveAttribute("aria-expanded", "true");
      await expectPlaced(page, index);
      // Two sentences, then one link for each source of this ruling.
      const box = boxes(page);
      await expect(box.locator("p:not(.ruling-note-links)")).toHaveText(sentences(ruling.sources.length));
      const links = box.locator("a");
      await expect(links).toHaveText(ruling.sources.map((source, i) => sourceLine(source, i)));
      for (const [i, source] of ruling.sources.entries()) {
        const link = links.nth(i);
        await expect(link).toHaveAttribute("href", source.url);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "noopener noreferrer");
        // Each takes a press at its middle and is high enough for it.
        const place = await link.boundingBox();
        expect(await isAt(link, place.x + place.width / 2, place.y + place.height / 2), `link ${i + 1} in the box`).toBe(true);
        expect(place.height).toBeGreaterThanOrEqual(finger ? 44 : 24);
      }
      // A second press shuts it.
      await hit(page, mark, hasTouch, `the ⓘ of ruling ${index + 1} of ${card.name}, again`);
      await expect(boxes(page)).toHaveCount(0);
      await expect(mark).toHaveAttribute("aria-expanded", "false");
    }
    await pageAtRest(page);
  }
  expectHealthyPage(page);
});

test("the publisher's answer is one press away from the open note; a press elsewhere shuts a floating note and leaves one that stands in the list", async ({ page, hasTouch }) => {
  await openRulings(page, SOURCES);
  // The link is not followed: the press is caught on its way and kept.
  await page.evaluate(() => {
    window.pressedLinks = [];
    document.addEventListener(
      "click",
      (event) => {
        const link = event.target.closest && event.target.closest("a[href]");
        if (!link) return;
        event.preventDefault();
        window.pressedLinks.push(link.href);
      },
      true
    );
  });
  const ruling = rulingsOf(SOURCES).reduce((best, each) => (each.sources.length > best.sources.length ? each : best));
  const index = rulingsOf(SOURCES).indexOf(ruling);
  const mark = marks(page).nth(index);
  await hit(page, mark, hasTouch, "the ⓘ");
  await expectPlaced(page, index);
  const links = boxes(page).locator("a");
  await expect(links).toHaveCount(ruling.sources.length);
  expect(ruling.sources.length).toBeGreaterThan(1);
  for (const [i, source] of ruling.sources.entries()) {
    await hit(page, links.nth(i), hasTouch, `link ${i + 1} in the box`);
    await expect.poll(() => page.evaluate(() => window.pressedLinks)).toEqual(ruling.sources.slice(0, i + 1).map((each) => each.url));
    // The note is still there for the next one.
    await expect(boxes(page)).toHaveCount(1);
  }
  // A press on the dialog's title leaves the dialog open. It shuts a note
  // that floats. A note that stands in the list stays, so that the list
  // does not move under a finger on its way to something else; the ⓘ shuts it.
  await hit(page, dialog(page).getByRole("heading"), hasTouch, "the dialog's title");
  await expect(dialog(page)).toBeVisible();
  if (await forFinger(page)) {
    await expect(boxes(page)).toHaveCount(1);
    await hit(page, mark, hasTouch, "the ⓘ, again");
  }
  await expect(boxes(page)).toHaveCount(0);
  // A press on another ruling's ⓘ moves the note there: one at a time.
  if (rulingsOf(SOURCES).length > 1) {
    const other = (index + 1) % rulingsOf(SOURCES).length;
    await hit(page, mark, hasTouch, "the ⓘ");
    await expect(items(page).nth(index).locator(".ruling-note")).toBeVisible();
    await marks(page).nth(other).scrollIntoViewIfNeeded();
    await hit(page, marks(page).nth(other), hasTouch, "the other ⓘ");
    await expect(items(page).nth(other).locator(".ruling-note")).toBeVisible();
    await expect(boxes(page)).toHaveCount(1);
  }
  expectHealthyPage(page);
});

// A mouse's pointer, on the suite's wide window, where the note floats, and
// on a narrow one, where it stands in the list (the desktop run only: the
// phone run has a finger).
for (const narrow of [false, true])
  test(`the pointer resting on the ⓘ shows the note, the way into the box keeps it, and leaving the ruling ends it${narrow ? ": on a narrow window" : ""}`, async ({ page, hasTouch }) => {
    test.skip(hasTouch, "a finger has no pointer that rests");
    if (narrow) await page.setViewportSize({ width: 390, height: 844 });
    await openRulings(page, MOST);
    expect(await forFinger(page)).toBe(narrow);
    const index = 0;
    const item = items(page).nth(index);
    const mark = marks(page).nth(index);
    // Where the pointer is, as the page is told when it moves.
    await page.evaluate(() =>
      document.addEventListener("pointermove", (event) => (window.pointerAt = [event.clientX, event.clientY]), true)
    );
    await mark.hover();
    await expect(boxes(page)).toHaveCount(1);
    await expect(mark).toHaveAttribute("aria-expanded", "true");
    const place = await expectPlaced(page, index);

    // A note that opens in the list moves the list, and the dialog makes
    // room for it: the ⓘ is no longer under the pointer, which has not
    // moved. A browser then tells the page, sooner or later or not at all,
    // that the pointer has left the ruling, and that it has come to what is
    // under it now, each at the place where it rests. The page is told both
    // here. The note stays, and no other opens.
    const rest = await page.evaluate(() => window.pointerAt);
    expect(rest).toHaveLength(2);
    const told = (element, [type, x, y]) =>
      element.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerType: "mouse" }));
    await item.evaluate(told, ["pointerout", ...rest]);
    if (rulingsOf(MOST).length > 1) await marks(page).nth(1).evaluate(told, ["pointerover", ...rest]);
    await page.waitForTimeout(600);
    await expect(boxes(page)).toHaveCount(1);
    await expect(mark).toHaveAttribute("aria-expanded", "true");
    expect(await boxes(page).boundingBox()).toEqual(place);
    await expect(boxes(page).locator("p:not(.ruling-note-links)")).toHaveText(sentences(rulingsOf(MOST)[index].sources.length));
    // The links of a note that is only looked at are for the pointer.
    for (const link of await boxes(page).locator("a").all()) await expect(link).toHaveAttribute("tabindex", "-1");

    // Down the ruling to its lower edge, then into the box, onto its first link.
    const ruling = await item.boundingBox();
    await page.mouse.move(ruling.x + ruling.width - 40, ruling.y + ruling.height - 2);
    const link = await boxes(page).locator("a").first().boundingBox();
    await page.mouse.move(link.x + link.width / 2, link.y + link.height / 2);
    await page.waitForTimeout(600);
    await expect(boxes(page)).toHaveCount(1);
    expect(await boxes(page).boundingBox()).toEqual(place);
    expect(await isAt(boxes(page).locator("a").first(), link.x + link.width / 2, link.y + link.height / 2)).toBe(true);

    // Away from the ruling and its box: the look ends.
    const title = await dialog(page).getByRole("heading").boundingBox();
    await page.mouse.move(title.x + 10, title.y + title.height / 2);
    await expect(boxes(page)).toHaveCount(0);
    await expect(mark).toHaveAttribute("aria-expanded", "false");

    // Resting on another ruling's ⓘ shows that ruling's note.
    if (rulingsOf(MOST).length > 1) {
      await marks(page).nth(1).hover();
      await expect(items(page).nth(1).locator(".ruling-note")).toBeVisible();
      await expect(boxes(page)).toHaveCount(1);
    }

    // Escape shuts a note that the pointer shows and leaves the dialog. On
    // the wide window the ⓘ is still under the pointer, which is not still:
    // the note stays shut until the pointer has been off the ⓘ.
    await page.keyboard.press("Escape");
    await expect(boxes(page)).toHaveCount(0);
    await expect(dialog(page)).toBeVisible();
    if (!narrow) {
      const last = marks(page).nth(rulingsOf(MOST).length > 1 ? 1 : 0);
      const at = await last.boundingBox();
      const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
      expect(await isAt(last, x, y)).toBe(true);
      for (let i = 0; i < 4; i++) {
        await page.mouse.move(x + (i % 2 ? 0 : 1), y);
        await page.waitForTimeout(80);
      }
      await page.waitForTimeout(400);
      await expect(boxes(page)).toHaveCount(0);
      const heading = await dialog(page).getByRole("heading").boundingBox();
      await page.mouse.move(heading.x + 10, heading.y + heading.height / 2);
      await last.hover();
      await expect(boxes(page)).toHaveCount(1);
    }
    expectHealthyPage(page);
  });

// A hand is not still. A note that opens in the list moves the list, and
// the dialog makes room for it: the ⓘ stands half in the dialog's margin,
// so the pointer that opened the note then lies in that margin, beside the
// note and outside the ruling, and goes on moving there by a pixel or two.
// The note stays: its ⓘ changes once. Two narrow windows with a mouse, the
// second half of a laptop's screen (the desktop run only).
const NARROW = [
  { width: 390, height: 844 },
  { width: 683, height: 650 },
];
for (const size of NARROW)
  test(`a note that the pointer opened in the list stays while the pointer stays where it opened it, and leaving ends it: at ${size.width} px`, async ({ page, hasTouch }) => {
    test.skip(hasTouch, "a finger has no pointer that rests");
    test.setTimeout(180_000);
    await page.setViewportSize(size);
    for (const card of new Set([MOST, SOURCES])) {
      await openRulings(page, card);
      expect(await forFinger(page)).toBe(true);
      // Every change of an ⓘ from shut to open and back is written down.
      await page.evaluate(() => {
        window.changes = [];
        const all = () => [...document.querySelectorAll(".ruling-note-mark")];
        new MutationObserver((records) => {
          for (const record of records) window.changes.push(`${all().indexOf(record.target) + 1} ${record.target.getAttribute("aria-expanded")}`);
        }).observe(document.querySelector(".rulings-list"), { attributes: true, attributeFilter: ["aria-expanded"], subtree: true });
      });
      const changes = () => page.evaluate(() => window.changes.splice(0));
      const count = rulingsOf(card).length;
      for (let index = 0; index < count; index++) {
        // The middle of the ⓘ's left third, of the ⓘ and of its right third.
        for (const sixth of [1, 3, 5]) {
          const what = `${card.name}, ⓘ ${index + 1}, ${sixth} sixths across it`;
          const mark = marks(page).nth(index);
          await mark.scrollIntoViewIfNeeded();
          const at = await mark.boundingBox();
          const [x, y] = [Math.round(at.x + (at.width * sixth) / 6), Math.round(at.y + at.height / 2)];
          expect(await isAt(mark, x, y), what).toBe(true);
          await page.mouse.move(x, y, { steps: 5 });
          // A pixel to and fro for half a second, then at rest.
          for (let i = 0; i < 8; i++) {
            await page.waitForTimeout(60);
            await page.mouse.move(x + (i % 2 ? 0 : 1), y);
          }
          await page.waitForTimeout(700);
          expect(await changes(), what).toEqual([`${index + 1} true`]);
          await expect(mark).toHaveAttribute("aria-expanded", "true");
          await expectPlaced(page, index);
          // Away to the dialog's title, where it is now: the look ends, and nothing else opens.
          const title = await dialog(page).getByRole("heading").boundingBox();
          await page.mouse.move(title.x + 10, title.y + title.height / 2, { steps: 5 });
          await expect(boxes(page)).toHaveCount(0);
          await page.waitForTimeout(500);
          expect(await changes(), what).toEqual([`${index + 1} false`]);
        }
      }
      // Out of the window in one move, from the ⓘ: the look ends as well.
      const mark = marks(page).first();
      await mark.scrollIntoViewIfNeeded();
      const at = await mark.boundingBox();
      await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 5 });
      await expect(boxes(page)).toHaveCount(1);
      await page.waitForTimeout(400);
      await page.mouse.move(size.width + 40, at.y + at.height / 2);
      await expect(boxes(page)).toHaveCount(0);
      await pageAtRest(page);
    }
    expectHealthyPage(page);
  });

test("the pointer opens a note by moving on the ⓘ: not when the dialog opens under it or the list brings the ⓘ under it", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a finger has no pointer that rests");
  const card = MOST;
  test.skip(rulingsOf(card).length < 2, "no card has two rulings");
  await openRulings(page, card);
  test.skip(await forFinger(page), "the desktop run's window");
  const first = await marks(page).first().boundingBox();
  const [x, y] = [Math.round(first.x + first.width / 2), Math.round(first.y + first.height / 2)];
  await dialog(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);

  // The pointer rests where the first ⓘ will stand, and the keyboard opens the dialog.
  await page.mouse.move(x, y, { steps: 3 });
  const count = rulingsOf(card).length;
  const badge = page.getByRole("button", { name: `${count} rulings for ${card.name}`, exact: true });
  await expect(badge).toHaveCount(1);
  await badge.focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await still(dialog(page));
  expect(await isAt(marks(page).first(), x, y)).toBe(true);
  await page.waitForTimeout(600);
  await expect(boxes(page)).toHaveCount(0);
  // It moves, by a pixel, on the ⓘ: the note shows.
  await page.mouse.move(x + 1, y);
  await expect(items(page).first().locator(".ruling-note")).toBeVisible();
  const title = await dialog(page).getByRole("heading").boundingBox();
  await page.mouse.move(title.x + 10, title.y + title.height / 2, { steps: 3 });
  await expect(boxes(page)).toHaveCount(0);

  // The dialog's content is held to a few lines and scrolled, which brings
  // the second ⓘ to a place where no ⓘ was. The pointer waits there.
  const content = dialog(page).locator(".MuiDialogContent-root");
  await content.evaluate((element) => (element.style.maxHeight = "90px"));
  await still(dialog(page));
  const second = marks(page).nth(1);
  const scrolled = async (top) => {
    await content.evaluate((element, to) => element.scrollTo(0, to), top);
    await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBe(top);
  };
  const far = await content.evaluate((element) => element.scrollHeight - element.clientHeight);
  let down = 0;
  let place = null;
  for (const top of [far, Math.round(far / 2), Math.round(far / 3)]) {
    await scrolled(top);
    const now = await second.boundingBox();
    const [px, py] = [Math.round(now.x + now.width / 2), Math.round(now.y + now.height / 2)];
    const there = await isAt(second, px, py);
    await scrolled(0);
    let taken = false;
    for (const mark of await marks(page).all()) taken = taken || (await isAt(mark, px, py));
    if (there && !taken) {
      down = top;
      place = [px, py];
      break;
    }
  }
  expect(place, "a place where the second ⓘ comes to stand and no ⓘ stands now").not.toBeNull();
  await page.mouse.move(...place, { steps: 3 });
  await page.waitForTimeout(300);
  await expect(boxes(page)).toHaveCount(0);
  await scrolled(down);
  expect(await isAt(second, ...place)).toBe(true);
  await page.waitForTimeout(600);
  await expect(boxes(page)).toHaveCount(0);
  // The ⓘ is not dead to the pointer: a pixel's move on it shows its note.
  await page.mouse.move(place[0] + 1, place[1]);
  await expect(items(page).nth(1).locator(".ruling-note")).toBeVisible();
  await expect(boxes(page)).toHaveCount(1);
  expectHealthyPage(page);
});

test("the keyboard reaches the ⓘ, Enter and Space open the note, and Escape closes it without closing the dialog", async ({ page }) => {
  const card = SOURCES;
  const ruling = rulingsOf(card)[0];
  await openRulings(page, card);
  const item = items(page).first();
  const mark = marks(page).first();
  const noteLinks = boxes(page).locator("a");
  const ownLinks = item.locator(".rulings-sources a");

  // Tab goes from the dialog to its close button and then to the first ⓘ.
  for (let i = 0; i < 4 && !(await mark.evaluate((element) => element === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(mark).toBeFocused();
  const ring = await mark.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);

  // Reaching it shows the note, as a look: its links do not take the keyboard.
  await expect(boxes(page)).toHaveCount(1);
  await expectPlaced(page, 0);
  await expect(noteLinks).toHaveCount(ruling.sources.length);
  for (const link of await noteLinks.all()) await expect(link).toHaveAttribute("tabindex", "-1");

  // Escape closes the note. The dialog stays, and the focus with the ⓘ.
  await page.keyboard.press("Escape");
  await expect(boxes(page)).toHaveCount(0);
  await expect(dialog(page)).toBeVisible();
  await expect(mark).toBeFocused();
  await expect(mark).toHaveAttribute("aria-expanded", "false");

  // Enter opens it, on purpose: now Tab goes through the links in the box ...
  await page.keyboard.press("Enter");
  await expect(boxes(page)).toHaveCount(1);
  await expect(mark).toHaveAttribute("aria-expanded", "true");
  for (const [i] of ruling.sources.entries()) {
    await page.keyboard.press("Tab");
    await expect(noteLinks.nth(i)).toBeFocused();
    await expect(noteLinks.nth(i)).not.toHaveAttribute("tabindex");
  }
  // ... and Escape from a link closes the note and gives the focus back to the ⓘ.
  await page.keyboard.press("Escape");
  await expect(boxes(page)).toHaveCount(0);
  await expect(dialog(page)).toBeVisible();
  await expect(mark).toBeFocused();

  // Space opens it too. Tab goes on past its last link, to the links under the ruling.
  await page.keyboard.press("Space");
  await expect(boxes(page)).toHaveCount(1);
  for (let i = 0; i <= ruling.sources.length; i++) await page.keyboard.press("Tab");
  await expect(ownLinks.first()).toBeFocused();
  if (await forFinger(page)) {
    // A note that stands in the list stays until it is shut: Escape from one of its links.
    await expect(boxes(page)).toHaveCount(1);
    await page.keyboard.press("Shift+Tab");
    await expect(noteLinks.last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(mark).toBeFocused();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(ownLinks.first()).toBeFocused();
  }
  // A floating note shut when the keyboard left it.
  await expect(boxes(page)).toHaveCount(0);

  // Back on the ⓘ the note is a look again, and Tab goes straight on to
  // the links under the ruling: no link is met twice on the way.
  await page.keyboard.press("Shift+Tab");
  await expect(mark).toBeFocused();
  await expect(boxes(page)).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(ownLinks.first()).toBeFocused();
  await expect(boxes(page)).toHaveCount(0);

  // Enter on a note that is a look keeps it, as one opened on purpose: its
  // links take the keyboard from then on. The next Enter shuts it.
  await page.keyboard.press("Shift+Tab");
  await expect(mark).toBeFocused();
  await expect(boxes(page)).toHaveCount(1);
  await expect(noteLinks.first()).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Enter");
  await expect(boxes(page)).toHaveCount(1);
  await expect(mark).toHaveAttribute("aria-expanded", "true");
  await expect(noteLinks.first()).not.toHaveAttribute("tabindex");
  await page.keyboard.press("Tab");
  await expect(noteLinks.first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(mark).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(boxes(page)).toHaveCount(0);
  await expect(mark).toHaveAttribute("aria-expanded", "false");
  await expect(mark).toBeFocused();

  // With no note shown, Escape closes the dialog as it always did.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  expectHealthyPage(page);
});

test("a screen reader is told the note once: the ⓘ has a name and a state, and the box is said from a place that was empty", async ({ page }) => {
  const card = MOST;
  const rulings = rulingsOf(card);
  await openRulings(page, card);
  // One place per ruling that says what is put into it, empty while the note is shut.
  const regions = dialog(page).getByRole("status");
  await expect(regions).toHaveCount(rulings.length);
  for (const [index] of rulings.entries()) {
    const mark = marks(page).nth(index);
    const region = items(page).nth(index).getByRole("status");
    await expect(mark).toHaveAccessibleName(nameOfMark(index + 1, rulings.length));
    await expect(mark).toHaveAttribute("aria-controls", await region.getAttribute("id"));
    await expect(region).toBeEmpty();
    // The box is not the button's description as well, or it would be said twice.
    expect(await mark.getAttribute("aria-describedby")).toBeNull();
    expect(await mark.getAttribute("title")).toBeNull();
  }
  // Shown, the box is in its ruling's place and in no other, and is no tooltip or dialog of its own.
  await marks(page).first().click();
  await expect(regions.first().locator(".ruling-note")).toBeVisible();
  await expect(regions.first()).toContainText(sentences(rulings[0].sources.length)[0]);
  expect(await boxes(page).getAttribute("role")).toBeNull();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  for (let index = 1; index < rulings.length; index++) await expect(regions.nth(index)).toBeEmpty();
  // The ruling's text, the ⓘ, the box and the links under the ruling follow each other in the page.
  const order = await items(page).first().evaluate((item) => [...item.children].map((child) => child.className || child.tagName));
  expect(order).toEqual(["P", "ruling-note-mark", "ruling-note-region", "rulings-sources"]);
  expectHealthyPage(page);
});

// On a first visit the analytics question is on the page. Every control this
// adds is tried in that state: at the two window sizes of the suite, at a
// width between them, and on a wide window that is used with a finger (the
// last two in the desktop run only).
const FIRST_VISITS = [
  { name: "" },
  { name: " at 960 px", width: 960, height: 800 },
  { name: " at 1024 px with a finger", width: 1024, height: 768, touch: true },
];
for (const visit of FIRST_VISITS) test.describe(() => {
  if (visit.touch) test.use({ hasTouch: true });
  test(`on a first visit every ⓘ and every link of a note takes a press at its middle, and no press area meets another or a link${visit.name}`, async ({ page, hasTouch }, testInfo) => {
    test.skip(Boolean(visit.width) && testInfo.project.name !== "desktop", "the other windows are tried once");
    test.setTimeout(120_000);
    if (visit.width) await page.setViewportSize({ width: visit.width, height: visit.height });
    for (const card of new Set([MOST, SOURCES, SHORT])) {
      await openRulings(page, card);
      // The question is on the page, unanswered, under the dialog.
      await expect(question(page)).toBeAttached();
      expect(await page.evaluate((key) => localStorage.getItem(key), `${SITE}.analytics-choice`)).toBeNull();
      const finger = await forFinger(page);
      if (visit.touch) expect(finger).toBe(true);
      const window = page.viewportSize();
      const paper = await dialog(page).boundingBox();
      const count = await marks(page).count();
      expect(count).toBe(rulingsOf(card).length);

      // What takes the press for each ⓘ: 44px by 44px for a finger, 24px by 24px else.
      const areas = [];
      for (let i = 0; i < count; i++) {
        const mark = marks(page).nth(i);
        await mark.scrollIntoViewIfNeeded();
        const area = await pressArea(mark);
        areas.push(area);
        expect(area.width, `ⓘ ${i + 1}`).toBeGreaterThanOrEqual(finger ? 44 : 24);
        expect(area.height, `ⓘ ${i + 1}`).toBeGreaterThanOrEqual(finger ? 44 : 24);
        // Inside the dialog, so that none of it is cut off, and the ⓘ takes the press all over it.
        expect(area.x).toBeGreaterThanOrEqual(paper.x);
        expect(area.x + area.width).toBeLessThanOrEqual(paper.x + paper.width);
        expect(inside(await mark.boundingBox(), window)).toBe(true);
        for (const [fx, fy] of [[0.5, 0.5], [0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95]]) {
          const [x, y] = [area.x + fx * area.width, area.y + fy * area.height];
          expect(await isAt(mark, x, y), `ⓘ ${i + 1} of ${card.name} at ${fx}, ${fy} of its press area`).toBe(true);
        }
        // The ruling's links begin below it, also under a text of one line.
        const sources = await items(page).nth(i).locator(".rulings-sources").boundingBox();
        expect(sources.y, `the links of ruling ${i + 1} of ${card.name}`).toBeGreaterThanOrEqual(area.y + area.height);
      }
      // No press area meets the next one, a source link or the close button.
      const others = [];
      for (const link of await dialog(page).locator(".rulings-sources a").all()) others.push(await link.boundingBox());
      others.push(await dialog(page).getByRole("button", { name: "Close", exact: true }).boundingBox());
      expect(others.length).toBeGreaterThan(1);
      areas.forEach((area, i) => {
        areas.slice(i + 1).forEach((next, j) => expect(overlaps(area, next), `press areas ${i + 1} and ${i + j + 2} of ${card.name}`).toBe(false));
        others.forEach((other) => expect(overlaps(area, other), `press area ${i + 1} of ${card.name} and a link or the close button`).toBe(false));
      });

      // Each ⓘ opens its note with a press at its middle, and each link of the note is on top at its own middle.
      for (let i = 0; i < count; i++) {
        const mark = marks(page).nth(i);
        await mark.scrollIntoViewIfNeeded();
        await hit(page, mark, hasTouch, `the ⓘ of ruling ${i + 1} of ${card.name}`);
        await expectPlaced(page, i);
        const links = boxes(page).locator("a");
        const places = [];
        for (const link of await links.all()) {
          const place = await link.boundingBox();
          places.push(place);
          expect(await isAt(link, place.x + place.width / 2, place.y + place.height / 2), `a link in the box of ruling ${i + 1}`).toBe(true);
          expect(place.height).toBeGreaterThanOrEqual(finger ? 44 : 24);
        }
        places.forEach((place, a) => places.slice(a + 1).forEach((next) => expect(overlaps(place, next)).toBe(false)));
        await hit(page, mark, hasTouch, `the ⓘ of ruling ${i + 1} of ${card.name}, again`);
        await expect(boxes(page)).toHaveCount(0);
      }

      // The dialog closes with its button as before, and the question is still there to be answered.
      await hit(page, dialog(page).getByRole("button", { name: "Close", exact: true }), hasTouch, "the close button");
      await expect(dialog(page)).toHaveCount(0);
      await expect(question(page)).toBeVisible();
      expect(await page.evaluate((key) => localStorage.getItem(key), `${SITE}.analytics-choice`)).toBeNull();
      await pageAtRest(page);
    }
    expectHealthyPage(page);
  });
});

test("where there is no room under a ruling its floating box stands above it, still clear of the ruling", async ({ page, hasTouch }) => {
  const card = MOST;
  const last = rulingsOf(card).length - 1;
  test.skip(last === 0, "no card has two rulings");
  await openRulings(page, card);
  test.skip(await forFinger(page), "the note stands in the list here");
  // A window just high enough for the dialog: under its last ruling there is the dialog's last sentence and nothing more.
  const paper = await dialog(page).boundingBox();
  const usual = page.viewportSize();
  await page.setViewportSize({ width: usual.width, height: Math.ceil(paper.height) + 64 });
  await still(dialog(page));
  const mark = marks(page).nth(last);
  await mark.scrollIntoViewIfNeeded();
  await hit(page, mark, hasTouch, "the last ⓘ");
  const place = await expectPlaced(page, last);
  const ruling = await items(page).nth(last).boundingBox();
  expect(place.y + place.height, "the box stands above its ruling").toBeLessThanOrEqual(ruling.y);
  await expect(boxes(page)).toHaveAttribute("data-popper-placement", "top-end");
  // On the window as it was, the first ruling's box has the room under it.
  await page.setViewportSize(usual);
  await still(dialog(page));
  await hit(page, marks(page).first(), hasTouch, "the first ⓘ");
  const first = await expectPlaced(page, 0);
  const top = await items(page).first().boundingBox();
  expect(first.y).toBeGreaterThanOrEqual(top.y + top.height);
  await expect(boxes(page)).toHaveAttribute("data-popper-placement", "bottom-end");
  expectHealthyPage(page);
});

// A window too low for the dialog: a phone held sideways, and a low window
// with a mouse. The ruling with the most sources has the highest box.
const MANY = rulingsOf(SOURCES).reduce((best, each) => (each.sources.length > best.sources.length ? each : best));

test.describe(() => {
  test.use({ hasTouch: true });
  test("on a phone held sideways the note stands in the list and the dialog scrolls to every link of it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one window size of its own");
    await page.setViewportSize({ width: 844, height: 390 });
    const index = rulingsOf(SOURCES).indexOf(MANY);
    await openRulings(page, SOURCES);
    const mark = marks(page).nth(index);
    await mark.scrollIntoViewIfNeeded();
    await hit(page, mark, true, "the ⓘ");
    // The box may be higher than what the dialog shows at once; it is still
    // in the list, over nothing, and the dialog scrolls to each of its links.
    await expectPlaced(page, index, { wholeInWindow: false });
    const links = boxes(page).locator("a");
    await expect(links).toHaveCount(MANY.sources.length);
    for (const link of await links.all()) {
      await link.scrollIntoViewIfNeeded();
      const place = await link.boundingBox();
      expect(inside(place, page.viewportSize())).toBe(true);
      expect(await isAt(link, place.x + place.width / 2, place.y + place.height / 2)).toBe(true);
      expect(place.height).toBeGreaterThanOrEqual(44);
    }
    expectHealthyPage(page);
  });
});

// How many lines the words of a link take.
const lineCount = (link) =>
  link.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  });
// The room a paragraph of links has for a line, and the size of its letters.
const roomFor = (links) =>
  links.evaluate((element) => {
    const style = getComputedStyle(element);
    return { width: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), size: style.fontSize };
  });
// The card with the longest line of a source link.
const WIDEST = most((card) => Math.max(...rulingsOf(card).flatMap((ruling) => ruling.sources.map((source, i) => sourceLine(source, i).length))));

// Phones narrower than the suite's: 360 px is a common width, 320 px the
// narrowest. A link of the note that breaks in the middle of its date
// where the same link under the ruling does not is a note twice as high.
for (const width of [360, 320]) test.describe(() => {
  test.use({ hasTouch: true });
  test(`on a phone ${width} px wide a link of the note has the room and the size of the same link under its ruling, and takes as many lines`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one window size of its own");
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 740 });
    const lines = { note: [], ruling: [] };
    for (const card of new Set([SOURCES, WIDEST, MOST])) {
      await openRulings(page, card);
      for (const [index, ruling] of rulingsOf(card).entries()) {
        const what = `${card.name}, ruling ${index + 1}`;
        const item = items(page).nth(index);
        const mark = item.locator(".ruling-note-mark");
        await mark.scrollIntoViewIfNeeded();
        await hit(page, mark, true, `the ⓘ of ${what}`);
        // In the list, over nothing and clear of the ⓘ's press area; it may be higher than what the dialog shows at once.
        await expectPlaced(page, index, { wholeInWindow: false });
        const [here, under] = [await roomFor(item.locator(".ruling-note-links")), await roomFor(item.locator(".rulings-sources"))];
        expect(here.size, what).toBe(under.size);
        expect(here.width, what).toBeGreaterThanOrEqual(under.width);
        const [inNote, own] = [item.locator(".ruling-note a"), item.locator(".rulings-sources a")];
        await expect(inNote).toHaveCount(ruling.sources.length);
        for (const [i] of ruling.sources.entries()) {
          lines.note.push(await lineCount(inNote.nth(i)));
          lines.ruling.push(await lineCount(own.nth(i)));
        }
        await hit(page, mark, true, `the ⓘ of ${what}, again`);
        await expect(boxes(page)).toHaveCount(0);
      }
      await pageAtRest(page);
    }
    expect(lines.note.length).toBeGreaterThan(2);
    expect(lines.note).toEqual(lines.ruling);
    // At 360 px there are links that take one line: the check above is of something.
    if (width >= 360) expect(lines.note.filter((count) => count === 1).length).toBeGreaterThan(0);
    test.info().annotations.push({ type: "lines", description: `${lines.note.length} links, ${lines.note.filter((count) => count > 1).length} on more than one line` });
    expectHealthyPage(page);
  });
});

test("on a window too low for a floating box under or above its ruling the box stays inside the window", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one window size of its own");
  const index = rulingsOf(SOURCES).indexOf(MANY);
  await openRulings(page, SOURCES);
  expect(await forFinger(page)).toBe(false);
  // As low as leaves room for the box neither under its ruling nor above it.
  const mark = marks(page).nth(index);
  await mark.click();
  await expect(boxes(page)).toBeVisible();
  const high = (await boxes(page).boundingBox()).height;
  const ruling = (await items(page).nth(index).boundingBox()).height;
  await mark.click();
  await expect(boxes(page)).toHaveCount(0);
  const height = Math.floor(ruling + 2 * high);
  await page.setViewportSize({ width: 1280, height });
  await still(dialog(page));
  await mark.scrollIntoViewIfNeeded();
  await mark.click();
  // Here it may lie over its ruling, whose links it repeats, but not outside the window.
  const place = await expectPlaced(page, index, { clearOfRuling: false });
  expect(place.height).toBeLessThanOrEqual(height - 16);
  const links = boxes(page).locator("a");
  await expect(links).toHaveCount(MANY.sources.length);
  for (const link of await links.all()) {
    const at = await link.boundingBox();
    expect(inside(at, page.viewportSize())).toBe(true);
    expect(await isAt(link, at.x + at.width / 2, at.y + at.height / 2)).toBe(true);
  }
  expectHealthyPage(page);
});

test("a floating note whose ruling is scrolled out of the dialog is not left standing over the page", async ({ page }) => {
  const card = MOST;
  test.skip(rulingsOf(card).length < 2, "no card has two rulings");
  await openRulings(page, card);
  test.skip(await forFinger(page), "the note stands in the list here and scrolls with it");
  // The list scrolls inside the dialog on a low window. Here the dialog's
  // content is held to a few lines, which scrolls the same way.
  const content = dialog(page).locator(".MuiDialogContent-root");
  await content.evaluate((element) => (element.style.maxHeight = "60px"));
  await still(dialog(page));
  await marks(page).first().click();
  await expect(boxes(page)).toBeVisible();
  await content.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  // The first ruling is out of sight now, and its note with it.
  const [ruling, shown] = [await items(page).first().boundingBox(), await content.boundingBox()];
  expect(ruling.y + ruling.height).toBeLessThan(shown.y);
  await expect(boxes(page)).toBeHidden();
  await expect(boxes(page)).toHaveCount(1);
  // Back in view, the ruling has its note again.
  await content.evaluate((element) => element.scrollTo(0, 0));
  await expect(boxes(page)).toBeVisible();
  expectHealthyPage(page);
});

// WCAG relative luminance and contrast ratio, for the ⓘ: a glyph, not a text.
const luminance = ([r, g, b]) => {
  const c = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const rgb = (colour) => colour.match(/[\d.]+/g).slice(0, 3).map(Number);

test("the ⓘ and the words of the note keep their contrast", async ({ page }) => {
  await openRulings(page, SOURCES);
  const mark = marks(page).first();
  const ground = await dialog(page).evaluate((paper) => getComputedStyle(paper).backgroundColor);
  // The ⓘ at rest, away from the pointer; then open, in the site's own colour.
  await page.mouse.move(0, 0);
  const shut = contrast(rgb(await mark.evaluate((element) => getComputedStyle(element).color)), rgb(ground));
  expect(shut).toBeGreaterThanOrEqual(3);
  await mark.click();
  await expect(boxes(page)).toBeVisible();
  await page.mouse.move(0, 0);
  const open = contrast(rgb(await mark.evaluate((element) => getComputedStyle(element).color)), rgb(ground));
  expect(open).toBeGreaterThanOrEqual(3);
  // The words, by the suite's own check (e2e/contrast.mjs): two sentences and a link for each source.
  const words = await expectReadable(boxes(page), "the box of the note");
  expect(words.length).toBe(2 + rulingsOf(SOURCES)[0].sources.length);
  // The sentences are 16px, the links as large as those under the ruling.
  expect(Math.min(...words.map((row) => row.size))).toBeGreaterThanOrEqual(14);
  test.info().annotations.push({
    type: "lowest contrast",
    description: `ⓘ shut ${shut.toFixed(2)}, open ${open.toFixed(2)}, words ${Math.min(...words.map((row) => row.ratio))}`,
  });
  expectHealthyPage(page);
});

test("in another language the ⓘ and its note say every text in it", async ({ page }) => {
  // A made-up language that lives in the tests only (e2e/made-up-language.mjs):
  // English in wide letters. The cards keep their English names here.
  const card = SOURCES;
  const rulings = rulingsOf(card);
  const said = (text, values = {}) => madeUp(text).replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));
  await speak(page, { file: languageFile(), rulings: rulingTexts() });
  const badge = rulings.length === 1 ? said("{count} ruling for {title}", { count: 1, title: card.name }) : said("{count} rulings for {title}", { count: rulings.length, title: card.name });
  await openRulings(page, card, `./?lang=${CODE}&find=${encodeURIComponent(card.name)}`, badge);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  for (const [index, ruling] of rulings.entries()) {
    const mark = marks(page).nth(index);
    await expect(mark).toHaveAccessibleName(
      rulings.length > 1 ? said("About this summary (ruling {number} of {count})", { number: index + 1, count: rulings.length }) : said("About this summary")
    );
    await mark.click();
    const box = items(page).nth(index).locator(".ruling-note");
    // A ruling shown in another language's words says so after its links
    // (e2e/translation-note.spec.mjs has the rest of that).
    await expect(box.locator("p:not(.ruling-note-links)")).toHaveText(
      [...sentences(ruling.sources.length), "Translated from the English ruling. The English text is the official one."].map((text) => said(text))
    );
    // The label of a link is the language's; who answered, and when, stay as the source has them.
    await expect(box.locator("a")).toHaveText(
      ruling.sources.map((source, i) => sourceLine(source, i, said("Source"), said("Source {number}")))
    );
    // Not a letter of English is left in the box but those names.
    const rest = ruling.sources.reduce((text, source) => text.split(source.author).join(""), await box.innerText());
    expect(rest.match(/[A-Za-z]+/g)).toBeNull();
    await mark.click();
    await expect(boxes(page)).toHaveCount(0);
  }
  expectHealthyPage(page);
});
