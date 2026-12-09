// The count chips beside the search field (src/kinds/): a click on a chip
// shows its kind, in the number the chip showed; the way back; hiding one
// kind; a search whose matches are of a kind that is not in the list; the
// keyboard; what a screen reader hears; the address; the contrast of the
// chips' text and of the line round a picked chip (read with contrast.mjs);
// the tooltip, which a press shuts; every one of these controls on a first
// visit, with the analytics question still on the page; and the area round
// each chip that takes a finger's press on a touch screen. Runs at 1280x800
// and 390x844, and some of it at other sizes as well.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/count-chips.test.mjs pins it). What differs between the sites is in
// count-chips.site.mjs: the kinds, their words and the searches to try.
import site from "./count-chips.site.mjs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";
import { steadyTexts } from "./contrast.mjs";

const KINDS = site.kinds;
const [FIRST, SECOND] = KINDS;
const LAST = KINDS[KINDS.length - 1];
const byKey = (key) => KINDS.find((kind) => kind.key === key);
const others = (kind) => KINDS.filter((other) => other !== kind);

const chip = (page, kind) => page.locator(".search-count").nth(KINDS.indexOf(kind));
const entries = (page) => page.locator(".cards-container > *");
const searchBox = (page) => page.locator(".search-container input").first();
const panelHeader = (page) => page.locator("#panel1-header");
const footer = (page) => page.getByRole("contentinfo");
const shownLine = (page) => page.locator(".kinds-shown [role=status]");
const showAll = (page) => page.getByRole("button", { name: "Show all", exact: true });
const hiddenNote = (page) => page.locator(".hidden-matches");
const suggestionNote = (page) => page.locator(".suggestion-note");
const tooltip = (page, text) => page.getByRole("tooltip").filter({ hasText: text });
const question = (page) => page.getByRole("region", { name: "May we count your visit?" });

// "a", "a and b", "a, b and c": the test's own copy of the page's rule.
const listed = (words) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
const counted = (count, kind) => `${count} ${count === 1 ? kind.one : kind.many}`;
const named = (kind) => kind.tip || kind.many;
// Expects the address to end with these kinds in the list. (One of the sites
// writes the comma between two kinds as %2C; it reads the same.)
const expectAddress = (page, kinds) =>
  expect
    .poll(() => decodeURIComponent(page.url()), { message: "the address" })
    .toMatch(new RegExp(`[?&]${site.param}=${kinds.map((kind) => kind.address).join(",")}$`));
const sum = (kinds) => kinds.reduce((total, kind) => total + kind.total, 0);

// Every change on its way has arrived: the panel and the chips change their
// colours and the panel its height over a moment, and a look meets them at
// the end of it.
const settled = (page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished.catch(() => {}))
    )
  );

/** The number a chip shows. */
const shown = async (page, kind) => parseInt(await chip(page, kind).textContent(), 10);

async function open(page, search = "") {
  await page.goto(`./${search}`);
  await expect(searchBox(page)).toBeVisible();
  if (!search) await expect(entries(page).first()).toBeVisible();
}

/** Scrolls until every entry is shown, which is when the footer is drawn. */
async function toEndOfList(page) {
  for (let i = 0; i < 60 && (await footer(page).count()) === 0; i++) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  }
  await expect(footer(page)).toBeVisible();
}

/** Expects the whole list to hold exactly these kinds, each in full. */
async function expectListOf(page, kinds) {
  await expect.poll(() => entries(page).count()).toBe(Math.min(30, sum(kinds)));
  await toEndOfList(page);
  await expect(entries(page)).toHaveCount(sum(kinds));
  const onScreen = await site.kindsOnScreen(page);
  for (const kind of KINDS)
    expect(
      onScreen.filter((key) => key === kind.key).length,
      `${kind.many} in the list`
    ).toBe(kinds.includes(kind) ? kind.total : 0);
}

/** Expects every kind to be in the list and nothing picked, as the page opens. */
async function expectAllShown(page) {
  for (const kind of KINDS) await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "false");
  await expect(shownLine(page)).toHaveText("");
  await expect(showAll(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(new RegExp(`[?&]${site.param}=`));
}

for (const kind of KINDS) {
  test(`a click on the chip of the ${kind.many} shows them, in the number the chip showed`, async ({ page }) => {
    await open(page);
    expect(await shown(page, kind)).toBe(kind.total);
    await chip(page, kind).click();
    await expectListOf(page, [kind]);
    // The chip still says its number, and the others say what they would add.
    for (const other of KINDS) expect(await shown(page, other)).toBe(other.total);
    await expect(shownLine(page)).toHaveText(`Showing only ${kind.many}.`);
    expectHealthyPage(page);
  });
}

test("a second kind is added with one more click, in the number its chip showed", async ({ page }) => {
  await open(page);
  await chip(page, LAST).click();
  await expect(chip(page, LAST)).toHaveAttribute("aria-pressed", "true");
  expect(await shown(page, SECOND)).toBe(SECOND.total);
  await chip(page, SECOND).click();
  await expectListOf(page, [SECOND, LAST]);
  await expect(shownLine(page)).toHaveText(`Showing only ${listed([SECOND.many, LAST.many])}.`);
  // And it is taken out again the same way.
  await chip(page, SECOND).click();
  await expect(shownLine(page)).toHaveText(`Showing only ${LAST.many}.`);
  await expect(entries(page)).toHaveCount(Math.min(30, LAST.total));
  expectHealthyPage(page);
});

test("Show all brings every kind back in one click, and so does the only chip left", async ({ page }) => {
  await open(page);
  await expectAllShown(page);

  await chip(page, FIRST).click();
  await expect(showAll(page)).toBeVisible();
  await showAll(page).click();
  await expectAllShown(page);
  await expect(entries(page)).toHaveCount(Math.min(30, sum(KINDS)));

  // The chip of the only kind in the list: taking it out would leave nothing.
  await chip(page, SECOND).click();
  await expect(chip(page, SECOND)).toHaveAttribute("aria-pressed", "true");
  await chip(page, SECOND).click();
  await expectAllShown(page);

  // From a view with several kinds out.
  await chip(page, FIRST).click();
  await chip(page, SECOND).click();
  await showAll(page).click();
  await expectAllShown(page);
  expectHealthyPage(page);
});

test("hiding one kind takes a click on each of the others", async ({ page }) => {
  await open(page);
  const kept = others(LAST);
  for (const kind of kept) await chip(page, kind).click();
  await expectAddress(page, kept);
  for (const kind of kept) await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, LAST)).toHaveAttribute("aria-pressed", "false");
  await expect(chip(page, LAST)).toHaveClass(/\bout\b/);
  await expect(shownLine(page)).toHaveText(`Showing only ${listed(kept.map((kind) => kind.many))}.`);
  await expectListOf(page, kept);
  // One more click and the kind is back: every kind is in the list again.
  await chip(page, LAST).click();
  await expectAllShown(page);
  expectHealthyPage(page);
});

test("a click on the 1 beside the search field keeps the one entry that was found", async ({ page }) => {
  const kind = byKey(site.one.kind);
  await open(page);
  await searchBox(page).fill(site.one.text);
  await expect(entries(page)).toHaveCount(1);
  expect(await shown(page, kind)).toBe(1);
  await chip(page, kind).click();
  await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
  await expect(entries(page)).toHaveCount(1);
  expect(await site.kindsOnScreen(page)).toEqual([kind.key]);
  await expect(hiddenNote(page)).toHaveCount(0);
  expectHealthyPage(page);
});

test("a search whose only match is of a kind that is not in the list says so, and shows it in one click", async ({ page }) => {
  const kind = byKey(site.one.kind);
  const other = others(kind)[0];
  await open(page);
  await chip(page, other).click();
  await searchBox(page).fill(site.one.text);
  await expect(entries(page)).toHaveCount(0);
  await expect(hiddenNote(page)).toHaveText(`1 match is hidden. Show ${kind.many}`);
  await expect(page.getByRole("status").filter({ has: hiddenNote(page) })).toBeVisible();
  // The chip of the kind says the one it would add.
  expect(await shown(page, kind)).toBe(1);
  expect(await shown(page, other)).toBe(0);

  await hiddenNote(page).getByRole("button", { name: `Show ${kind.many}`, exact: true }).click();
  await expect(entries(page)).toHaveCount(1);
  expect(await site.kindsOnScreen(page)).toEqual([kind.key]);
  await expect(hiddenNote(page)).toHaveCount(0);
  // The kind was added to the one that was picked, not put in its place.
  await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, other)).toHaveAttribute("aria-pressed", "true");
  expectHealthyPage(page);
});

test("a link to such a search opens with the same note, and a search that finds nothing anywhere has none", async ({ page }) => {
  const kind = byKey(site.one.kind);
  const other = others(kind)[0];
  await open(page, `?find=${encodeURIComponent(site.one.text)}&${site.param}=${other.address}`);
  await expect(entries(page)).toHaveCount(0);
  await expect(hiddenNote(page)).toHaveText(`1 match is hidden. Show ${kind.many}`);
  // Nothing matches this in any kind, and no name is near it: nothing is hidden.
  await searchBox(page).fill("qqzzxxvv");
  await expect(entries(page)).toHaveCount(0);
  await expect(hiddenNote(page)).toHaveCount(0);
  for (const each of KINDS) expect(await shown(page, each)).toBe(0);
  expectHealthyPage(page);
});

test("with a misspelt name the chips count the closest names, also of a kind that is not in the list", async ({ page }) => {
  const kind = byKey(site.typo.kind);
  const without = byKey(site.typo.without);
  await open(page);
  await searchBox(page).fill(site.typo.text);
  await expect(suggestionNote(page)).toBeVisible();
  const guesses = {};
  for (const each of KINDS) guesses[each.key] = await shown(page, each);
  expect(guesses[kind.key]).toBeGreaterThan(0);
  expect(guesses[without.key]).toBe(0);

  // Only a kind with no name near the text: the list is empty, and the
  // closest names are offered, in the numbers the chips showed before.
  await chip(page, without).click();
  await expect(entries(page)).toHaveCount(0);
  await expect(suggestionNote(page)).toHaveCount(0);
  const holding = KINDS.filter((each) => guesses[each.key] > 0);
  const hidden = holding.reduce((total, each) => total + guesses[each.key], 0);
  await expect(hiddenNote(page)).toHaveText(
    `Nothing matches. The closest ${hidden === 1 ? "name is" : "names are"} hidden. ` +
      `Show ${listed(holding.map((each) => each.many))}`
  );
  for (const each of KINDS) expect(await shown(page, each), each.many).toBe(guesses[each.key]);

  // A click on the chip adds its kind, in the number the chip showed.
  await chip(page, kind).click();
  await expect(entries(page)).toHaveCount(guesses[kind.key]);
  expect(await site.kindsOnScreen(page)).toEqual(Array(guesses[kind.key]).fill(kind.key));
  await expect(suggestionNote(page)).toBeVisible();
  await expect(hiddenNote(page)).toHaveCount(0);
  expectHealthyPage(page);
});

test("a screen reader hears what each chip counts, whether it is picked or hidden, and what a click will do", async ({ page }) => {
  await open(page);
  for (const kind of KINDS) {
    await expect(chip(page, kind)).toHaveRole("button");
    await expect(chip(page, kind)).toHaveAccessibleName(`${counted(kind.total, kind)}: show only ${named(kind)}`);
    await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "false");
  }

  await chip(page, FIRST).click();
  await expect(chip(page, FIRST)).toHaveAccessibleName(`${counted(FIRST.total, FIRST)}: show all again`);
  await expect(chip(page, FIRST)).toHaveAttribute("aria-pressed", "true");
  for (const kind of others(FIRST)) {
    await expect(chip(page, kind)).toHaveAccessibleName(
      `${counted(kind.total, kind)}, hidden: also show ${named(kind)}`
    );
    await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "false");
  }
  // The line under the chips is a status, so the change is spoken.
  await expect(page.getByRole("status").filter({ hasText: `Showing only ${FIRST.many}.` })).toBeVisible();
  await expect(showAll(page)).toHaveAccessibleDescription(`Showing only ${FIRST.many}.`);

  await chip(page, SECOND).click();
  for (const kind of [FIRST, SECOND]) {
    await expect(chip(page, kind)).toHaveAccessibleName(`${counted(kind.total, kind)}: hide ${named(kind)}`);
    await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
  }

  // With one entry found the chip says "1" and the kind's name for one.
  await searchBox(page).fill(site.one.text);
  const kind = byKey(site.one.kind);
  await expect(chip(page, kind)).toHaveAccessibleName(new RegExp(`^1 ${kind.one}[,:]`));
  expectHealthyPage(page);
});

// The line under the chips comes with a click on a chip and makes the panel
// higher. The chips and the search field must not move with it: a second
// click, or a finger still on the screen, would meet something else.
for (const size of [null, { width: 1000, height: 800 }, { width: 844, height: 390 }])
  test(`the chips stay where they are when the line under them comes and goes${size ? `, at ${size.width}x${size.height}` : ""}`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    await open(page);
    const tops = async () => {
      const top = async (locator) => (await locator.boundingBox()).y;
      return { chip: await top(chip(page, LAST)), field: await top(searchBox(page)) };
    };
    const expectTops = async (expected, when) => {
      const now = await tops();
      for (const part of ["chip", "field"])
        expect(Math.abs(now[part] - expected[part]), `the ${part} ${when}: ${expected[part]} to ${now[part]}`).toBeLessThanOrEqual(1);
    };
    const closed = await tops();
    await chip(page, LAST).click();
    await expect(showAll(page)).toBeVisible();
    await expectTops(closed, "with the line under the chips");
    await showAll(page).click();
    await expectAllShown(page);
    await expectTops(closed, "with the line gone again");
    expectHealthyPage(page);
  });

for (const size of [null, { width: 1280, height: 600 }])
  test(`the chips stay where they are in the open search panel too${size ? `, at ${size.width}x${size.height}` : ""}`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    await open(page);
    await panelHeader(page).getByTestId("ExpandMoreIcon").click();
    await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "true");
    // The panel has opened all the way: nothing in it is still on its way.
    await settled(page);
    const top = async () => (await chip(page, LAST).boundingBox()).y;
    const before = await top();
    await chip(page, LAST).click();
    await expect(showAll(page)).toBeVisible();
    await settled(page);
    expect(Math.abs((await top()) - before), "the chip, with the line under the chips").toBeLessThanOrEqual(1);
    await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "true");
    expectHealthyPage(page);
  });

test("the chips work from the keyboard, and the search panel stays shut", async ({ page }) => {
  await open(page);
  await searchBox(page).focus();
  await page.keyboard.press("Tab");
  await expect(chip(page, FIRST)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chip(page, FIRST)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, FIRST)).toBeFocused();
  await expect(shownLine(page)).toHaveText(`Showing only ${FIRST.many}.`);

  await page.keyboard.press("Tab");
  await expect(chip(page, SECOND)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(chip(page, SECOND)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, SECOND)).toBeFocused();

  // Show all comes after the last chip. It goes away when it is used, and
  // the keyboard's place moves to the first chip.
  for (let i = KINDS.indexOf(SECOND); i < KINDS.length; i++) await page.keyboard.press("Tab");
  await expect(showAll(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectAllShown(page);
  await expect(chip(page, FIRST)).toBeFocused();
  await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "false");

  // The button of the note: the place moves to the chip of the kind it showed.
  const kind = byKey(site.one.kind);
  const other = others(kind)[0];
  await chip(page, other).click();
  await searchBox(page).fill(site.one.text);
  await hiddenNote(page).getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(entries(page)).toHaveCount(1);
  await expect(chip(page, kind)).toBeFocused();
  await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "false");
  // The chip was given the keyboard by the page and opens no tooltip over
  // the line under the chips; it has one again when the keyboard comes back.
  await expect(shownLine(page)).toHaveText(`Showing only ${listed(KINDS.filter((each) => each === kind || each === other).map((each) => each.many))}.`);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await page.keyboard.press(KINDS.indexOf(kind) ? "Shift+Tab" : "Tab");
  await page.keyboard.press(KINDS.indexOf(kind) ? "Tab" : "Shift+Tab");
  await expect(chip(page, kind)).toBeFocused();
  await expect(tooltip(page, `Hide ${named(kind)}`)).toBeVisible();
  expectHealthyPage(page);
});

test("a press on a chip shuts its tooltip, which could lie over the line the press brings", async ({ page }, testInfo) => {
  await open(page);
  // With the keyboard: the tooltip says what a press will do, and goes when
  // the chip is pressed.
  await searchBox(page).focus();
  await page.keyboard.press("Tab");
  await expect(chip(page, FIRST)).toBeFocused();
  await expect(tooltip(page, `Show only ${named(FIRST)}`)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(shownLine(page)).toHaveText(`Showing only ${FIRST.many}.`);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // The other chips have theirs, and this one again once the keyboard is back.
  await page.keyboard.press("Tab");
  await expect(tooltip(page, `Also show ${named(SECOND)}`)).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(tooltip(page, "Show all again")).toBeVisible();

  // With a pointer, in a window with no room for a tooltip above the chips:
  // it opens below its chip, where the line and Show all come up.
  if (testInfo.project.use.hasTouch) return;
  await page.setViewportSize({ width: 600, height: 800 });
  await open(page);
  await chip(page, FIRST).hover();
  await expect(tooltip(page, `Show only ${named(FIRST)}`)).toBeVisible();
  await chip(page, FIRST).click();
  await expect(showAll(page)).toBeVisible();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // The pointer has not moved, and typing a search with it left there
  // changes the chip under it: still no tooltip.
  await searchBox(page).fill(site.one.text);
  await expect(entries(page)).toHaveCount(site.one.kind === FIRST.key ? 1 : 0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // When the pointer has left the chip and come back, the chip says what
  // the next click will do.
  await page.mouse.move(0, 0);
  await chip(page, FIRST).hover();
  await expect(tooltip(page, "Show all again")).toBeVisible();
  expectHealthyPage(page);
});

test("a click on a chip is one step in the address: a reload keeps it and Back undoes it", async ({ page }) => {
  await open(page);
  await chip(page, LAST).click();
  await expectAddress(page, [LAST]);
  await page.reload();
  await expect(chip(page, LAST)).toHaveAttribute("aria-pressed", "true");
  await expect(shownLine(page)).toHaveText(`Showing only ${LAST.many}.`);
  await expectListOf(page, [LAST]);

  await chip(page, FIRST).click();
  await expectAddress(page, [FIRST, LAST]);
  await page.goBack();
  await expectAddress(page, [LAST]);
  await expect(chip(page, FIRST)).toHaveAttribute("aria-pressed", "false");
  await page.goBack();
  await expectAllShown(page);
  await page.goForward();
  await expectAddress(page, [LAST]);
  // Show all is a step too, and writes the plain address.
  await showAll(page).click();
  await expectAllShown(page);
  await page.goBack();
  await expect(chip(page, LAST)).toHaveAttribute("aria-pressed", "true");
  expectHealthyPage(page);
});

// Every address that opened a list before the chips changed opens the same
// list: the address is read as it always was. These pass on the old chips too.
const smallest = [...KINDS].sort((a, b) => a.total - b.total).slice(0, 2);
const LINKS = [
  { name: "one kind", kinds: [smallest[0]] },
  { name: "two kinds", kinds: KINDS.filter((kind) => smallest.includes(kind)) },
  { name: "every kind but the first", kinds: others(FIRST) },
  { name: "no kind", kinds: [] },
];
for (const link of LINKS) {
  test(`a link with ${link.name} in the list opens that list`, async ({ page }) => {
    await open(page, `?${site.param}=${link.kinds.map((kind) => kind.address).join(",")}`);
    await expectListOf(page, link.kinds);
    expectHealthyPage(page);
  });
}

test("a link with no kind in the list says that nothing is shown, and offers all", async ({ page }) => {
  await open(page, `?${site.param}=`);
  await expect(entries(page)).toHaveCount(0);
  await expect(shownLine(page)).toHaveText("Nothing is shown.");
  for (const kind of KINDS) {
    await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "false");
    await expect(chip(page, kind)).toHaveClass(/\bout\b/);
    expect(await shown(page, kind)).toBe(kind.total);
  }
  await expect(hiddenNote(page)).toContainText(`${sum(KINDS)} matches are hidden.`);
  await showAll(page).click();
  await expectAllShown(page);
  await expect(entries(page)).toHaveCount(Math.min(30, sum(KINDS)));
  expectHealthyPage(page);
});

/**
 * What is drawn round a chip beyond its own box (its box-shadow): for each
 * layer its colour as [r, g, b] and how far it reaches, the outermost first.
 */
const drawnRound = (locator) =>
  locator.evaluate((element) =>
    [...getComputedStyle(element).boxShadow.matchAll(/rgba?\(([^)]+)\)((?:\s+-?[\d.]+px)+)/g)]
      .map(([, colour, lengths]) => {
        const [x, y, blur = 0, spread = 0] = lengths.trim().split(/\s+/).map(parseFloat);
        return {
          colour: colour.split(/[,/\s]+/).filter(Boolean).slice(0, 3).map(Number),
          reach: spread + blur + Math.max(Math.abs(x), Math.abs(y)),
        };
      })
      .sort((a, b) => b.reach - a.reach)
  );

// The contrast ratio of WCAG 2 between two colours, each as [r, g, b].
const ratio = (one, other) => {
  const luminance = (colour) => {
    const [r, g, b] = colour.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(one), luminance(other)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

const ground = (locator) => locator.evaluate((element) => getComputedStyle(element).backgroundColor);

test("the text of the chips reaches 4.5:1 in every state, and the line round a picked chip 3:1", async ({ page }, testInfo) => {
  // Every text under `locator`, in the colours that come out on screen once
  // the page has stopped changing them (contrast.mjs). 4.5:1 whatever the
  // size of the type.
  const check = async (state, locator = page.locator(".search-count-container")) => {
    const rows = await steadyTexts(locator);
    expect(rows.length, `texts read, ${state}`).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.unread, `"${row.text}", ${state}: a colour the reading does not know`).toBeNull();
      expect(row.ratio, `"${row.text}", ${row.colour} on ${row.ground}, ${state}`).toBeGreaterThanOrEqual(4.5);
    }
    return rows;
  };
  // The line round a picked chip is what shows the chip when its fill does
  // not, on the grey header: 3:1 against the header beside the chip, which
  // is what WCAG asks of the parts of a control. The header's colour is read
  // behind a chip that is out and has no fill.
  const checkLine = async (state) => {
    const [line] = await drawnRound(chip(page, FIRST));
    expect(line, `something drawn round the picked chip, ${state}`).toBeTruthy();
    const [{ ground: header }] = await steadyTexts(chip(page, LAST));
    expect(
      ratio(line.colour, rgb(header)),
      `the line round a picked chip, rgb(${line.colour}) on the header's ${header}, ${state}`
    ).toBeGreaterThanOrEqual(3);
  };
  await open(page);
  const opened = await check("as the page opens");
  expect(opened.length, "a text for every chip").toBeGreaterThanOrEqual(KINDS.length);

  // After a click: some kinds are in the list and some are not.
  await chip(page, FIRST).click();
  await expect(page).toHaveURL(new RegExp(`[?&]${site.param}=`));
  await expect(chip(page, FIRST)).toHaveClass(/\bpicked\b/);
  await check("after a click on the first chip");
  await checkLine("on the plain header");
  await expect(shownLine(page)).not.toHaveText("");
  await check("the line under the chips", page.locator(".kinds-shown"));

  if (!testInfo.project.use.hasTouch) {
    await chip(page, FIRST).hover();
    await check("a picked chip under the pointer", chip(page, FIRST));
    await chip(page, SECOND).hover();
    await check("a chip that is not in the list under the pointer", chip(page, SECOND));
    await showAll(page).hover();
    await check("Show all under the pointer", showAll(page));
  }
  // With the keyboard on a chip, and with it in the search field, the whole
  // header of the panel turns grey behind the chips.
  const plain = await ground(panelHeader(page));
  await searchBox(page).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(chip(page, SECOND)).toBeFocused();
  await settled(page);
  expect(await ground(panelHeader(page)), "the header with the keyboard on a chip").not.toBe(plain);
  await check("with the keyboard on a chip");
  await checkLine("on the grey header, the keyboard on a chip");

  // A chip that counts nothing, in and out of the list.
  await searchBox(page).fill(site.one.text);
  await expect(entries(page)).toHaveCount(site.one.kind === FIRST.key ? 1 : 0);
  await settled(page);
  expect(await ground(panelHeader(page)), "the header with the keyboard in the search field").not.toBe(plain);
  await check("after a search, the keyboard still in the search field");
  await checkLine("on the grey header, the keyboard in the search field");
  await open(page, `?find=${encodeURIComponent(site.one.text)}&${site.param}=${others(byKey(site.one.kind))[0].address}`);
  await expect(hiddenNote(page)).toBeVisible();
  await check("the note for an empty list", hiddenNote(page));
});

test("two picked chips side by side stay two: their fills and lines do not meet", async ({ page }) => {
  await open(page);
  await chip(page, FIRST).click();
  await chip(page, SECOND).click();
  for (const kind of [FIRST, SECOND]) await expect(chip(page, kind)).toHaveClass(/\bpicked\b/);
  await settled(page);
  const [first, second] = [await chip(page, FIRST).boundingBox(), await chip(page, SECOND).boundingBox()];
  const reach = async (kind) => (await drawnRound(chip(page, kind)))[0].reach;
  const between = second.x - (first.x + first.width);
  const free = between - (await reach(FIRST)) - (await reach(SECOND));
  expect(free, `what is left of the ${between}px between the first two chips`).toBeGreaterThanOrEqual(1);
});

test("a look is enough to tell which kinds are in the list: no tooltip is needed", async ({ page }) => {
  await open(page);
  await chip(page, FIRST).click();
  await expect(chip(page, FIRST)).toHaveClass(/\bpicked\b/);
  const look = (locator) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element);
      const picture = element.querySelector("img, svg");
      return {
        color: style.color,
        fill: style.backgroundColor,
        line: style.boxShadow,
        picture: picture ? getComputedStyle(picture).opacity : null,
      };
    });
  const picked = await look(chip(page, FIRST));
  for (const kind of others(FIRST)) {
    await expect(chip(page, kind)).toHaveClass(/\bout\b/);
    const out = await look(chip(page, kind));
    expect(out.color, `${kind.many}: the number's colour`).not.toBe(picked.color);
    expect(out.fill, `${kind.many}: the chip's fill`).not.toBe(picked.fill);
    expect(out.line, `${kind.many}: the line round the chip`).not.toBe(picked.line);
    if (out.picture !== null) expect(Number(out.picture), `${kind.many}: the icon`).toBeLessThan(1);
  }
  // The words are on the page, inside the window, with the way back beside them.
  await expect(shownLine(page)).toBeInViewport({ ratio: 1 });
  await expect(showAll(page)).toBeInViewport({ ratio: 1 });
  // No tooltip was opened by anything but the pointer resting on the chip.
  await page.mouse.move(0, 0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(shownLine(page)).toHaveText(`Showing only ${FIRST.many}.`);
});

// A first visit: the analytics question is on the page, between the search
// panel and the cards, and stays unanswered. Every chip, Show all and the
// button of the note are hit at their middle, by a pointer or a finger.
for (const size of [
  { width: 1280, height: 800 },
  { width: 1000, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`on a first visit at ${size.width}x${size.height} every chip and button takes a click at its middle`, async ({ page }, testInfo) => {
    await page.setViewportSize(size);
    await open(page);
    await expect(question(page)).toBeVisible();

    const hit = async (locator) => {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const onTop = await locator.evaluate((element, [px, py]) => {
        const top = document.elementFromPoint(px, py);
        return element === top || element.contains(top);
      }, [x, y]);
      expect(onTop, `the control is what is at its own middle (${Math.round(x)}, ${Math.round(y)})`).toBe(true);
      if (testInfo.project.use.hasTouch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    };

    for (const kind of KINDS) {
      await hit(chip(page, kind));
      await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
      await expect(entries(page)).toHaveCount(Math.min(30, kind.total));
      // The pointer still rests on the chip.
      await hit(showAll(page));
      await expectAllShown(page);
    }

    // A chip that is not in the list, and the button of the note.
    const kind = byKey(site.one.kind);
    const other = others(kind)[0];
    await hit(chip(page, other));
    await hit(chip(page, kind));
    await expect(chip(page, kind)).toHaveAttribute("aria-pressed", "true");
    await hit(chip(page, kind));
    await expect(chip(page, kind)).toHaveClass(/\bout\b/);
    await searchBox(page).fill(site.one.text);
    await expect(hiddenNote(page)).toBeVisible();
    await hit(hiddenNote(page).getByRole("button"));
    await expect(entries(page)).toHaveCount(1);

    // The question was in nobody's way and is still there to be answered.
    await expect(question(page)).toBeVisible();
    await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "false");
    expectHealthyPage(page);
  });
}

// A finger. On a touch screen a chip takes a press anywhere in the 44 px
// round its middle, and in all of itself where it is larger. The areas of
// two chips do not overlap and reach neither the search field nor the arrow
// that opens the panel. With a mouse a chip is as it was. Each of these is
// a first visit too: the analytics question is on the page, under the panel.
const FINGER = 44;
// A press is placed this far inside an edge. The browser takes a point for
// the whole pixel it lies in, so the last pixel of one area can be the first
// of the next.
const INSIDE = 2;

const onTouchScreen = (page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

/** The area a finger is owed round a chip: 44 px round its middle, or the chip where it is larger. */
async function areaOf(page, kind) {
  const box = await chip(page, kind).boundingBox();
  const width = Math.max(box.width, FINGER);
  const height = Math.max(box.height, FINGER);
  const left = box.x + box.width / 2 - width / 2;
  const top = box.y + box.height / 2 - height / 2;
  return { left, top, right: left + width, bottom: top + height, x: left + width / 2, y: top + height / 2 };
}

const cornersOf = (area) => [
  ["top left", area.left + INSIDE, area.top + INSIDE],
  ["top right", area.right - INSIDE, area.top + INSIDE],
  ["bottom left", area.left + INSIDE, area.bottom - INSIDE],
  ["bottom right", area.right - INSIDE, area.bottom - INSIDE],
];

/** The kind of the chip that is on top at a point, or null where no chip is. */
const chipAt = (page, x, y) =>
  page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest(".kind-chip")?.dataset.kind ?? null, [x, y]);

/** The kinds whose chips are pressed, in the order of the chips. */
const pressedKinds = (page) =>
  page.locator(".search-count[aria-pressed=true]").evaluateAll((chips) => chips.map((one) => one.dataset.kind));

// As the page opens, at four sizes; and after a search that leaves one digit
// on every chip, which makes a chip narrow, at the two sizes of a phone.
for (const { size, search } of [
  {},
  { size: { width: 360, height: 800 } },
  { size: { width: 1000, height: 800 } },
  { size: { width: 1280, height: 800 } },
  { search: site.one.text },
  { size: { width: 360, height: 800 }, search: site.one.text },
])
  test(`a finger presses a chip from every corner of the 44 px round its middle${size ? `, at ${size.width}x${size.height}` : ""}${search ? ", after a search" : ""}`, async ({ page }, testInfo) => {
    test.skip(!testInfo.project.use.hasTouch, "on a touch screen only");
    if (size) await page.setViewportSize(size);
    await open(page);
    expect(await onTouchScreen(page), "the browser says the first pointer is a finger").toBe(true);
    await expect(question(page)).toBeVisible();
    if (search) {
      await searchBox(page).fill(search);
      await expect(entries(page)).toHaveCount(1);
      await searchBox(page).blur();
    }

    for (const kind of KINDS) {
      const area = await areaOf(page, kind);
      for (const [corner, x, y] of cornersOf(area)) {
        const where = `the ${corner} corner of the area of the ${kind.many} (${Math.round(x)}, ${Math.round(y)})`;
        expect(await chipAt(page, x, y), `the chip on top at ${where}`).toBe(kind.key);
        await page.touchscreen.tap(x, y);
        await expect.poll(() => pressedKinds(page), { message: `the chips pressed by a tap at ${where}` }).toEqual([kind.key]);
        // The same tap again: the only chip in the list brings all back.
        await page.touchscreen.tap(x, y);
        await expectAllShown(page);
      }
    }

    // No tap went to the panel behind the chips or to the search field.
    await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "false");
    await expect(searchBox(page)).not.toBeFocused();
    await expect(question(page)).toBeVisible();
    expectHealthyPage(page);
  });

test("a finger between two chips presses one of the two, never the panel behind them", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "on a touch screen only");
  await open(page);
  await expect(question(page)).toBeVisible();
  for (let i = 0; i + 1 < KINDS.length; i++) {
    const pair = [KINDS[i], KINDS[i + 1]];
    const keys = pair.map((kind) => kind.key);
    const [left, right] = [await chip(page, pair[0]).boundingBox(), await chip(page, pair[1]).boundingBox()];
    const area = await areaOf(page, pair[0]);
    const x = (left.x + left.width + right.x) / 2;
    for (const y of [area.top + INSIDE, area.y, area.bottom - INSIDE]) {
      const where = `between the ${pair[0].many} and the ${pair[1].many} (${Math.round(x)}, ${Math.round(y)})`;
      expect(keys, `the chip on top ${where}`).toContain(await chipAt(page, x, y));
      await page.touchscreen.tap(x, y);
      await expect.poll(async () => (await pressedKinds(page)).length, { message: `chips pressed by a tap ${where}` }).toBe(1);
      expect(keys, `the chip pressed by a tap ${where}`).toContain((await pressedKinds(page))[0]);
      await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "false");
      await showAll(page).click();
      await expectAllShown(page);
    }
  }
  await expect(searchBox(page)).not.toBeFocused();
  expectHealthyPage(page);
});

test("the areas of the chips leave the search field, the arrow, Show all and the question their own", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "on a touch screen only");
  await open(page);
  await expect(question(page)).toBeVisible();
  const arrow = panelHeader(page).getByTestId("ExpandMoreIcon");
  const [first, last] = [await areaOf(page, FIRST), await areaOf(page, LAST)];
  const [field, arrowBox] = [await searchBox(page).boundingBox(), await arrow.boundingBox()];

  // The chips stand beside the field or, where a site gives the field a line
  // of its own in a narrow window, under it.
  const under = first.top > field.y + field.height - 0.5;

  // No chip is on top at the end of the field or at the edge of the arrow,
  // over the whole height of the areas; under the field, none is on top
  // along the field's foot, over the whole width of the areas.
  for (const y of [first.top + INSIDE, first.y, first.bottom - INSIDE]) {
    if (!under) expect(await chipAt(page, field.x + field.width - 1, y), `a chip at the end of the search field (y ${Math.round(y)})`).toBeNull();
    expect(await chipAt(page, arrowBox.x + 1, y), `a chip at the edge of the arrow (y ${Math.round(y)})`).toBeNull();
  }
  if (under)
    for (const x of [first.left + INSIDE, first.x, last.x, Math.min(last.right, field.x + field.width) - INSIDE])
      expect(await chipAt(page, x, field.y + field.height - 1), `a chip at the foot of the search field (x ${Math.round(x)})`).toBeNull();
  else expect(first.left, "the first area begins after the search field").toBeGreaterThanOrEqual(field.x + field.width);
  expect(last.right, "the last area ends before the arrow").toBeLessThanOrEqual(arrowBox.x);

  // The question lies under the panel, clear of every area.
  const asked = await question(page).boundingBox();
  for (const kind of KINDS)
    expect((await areaOf(page, kind)).bottom, `the area of the ${kind.many} ends above the question`).toBeLessThanOrEqual(asked.y);

  // A tap on the end of the field gives it the keyboard and presses no chip.
  await page.touchscreen.tap(field.x + field.width - INSIDE, field.y + field.height / 2);
  await expect(searchBox(page)).toBeFocused();
  expect(await pressedKinds(page)).toEqual([]);

  // A tap on the arrow opens the panel, and one more shuts it: in the middle
  // of the arrow, and on its edge beside the last chip. Chromium moves a
  // finger's press to the nearest control, and the arrow must not lose that
  // edge to the chip.
  for (const [where, into] of [
    ["the middle", arrowBox.width / 2],
    ["the edge beside the chips", 1],
  ]) {
    for (const expanded of ["true", "false"]) {
      const box = await arrow.boundingBox();
      await page.touchscreen.tap(box.x + into, box.y + box.height / 2);
      await expect(panelHeader(page), `the panel after a tap on ${where} of the arrow`).toHaveAttribute("aria-expanded", expanded);
      expect(await pressedKinds(page), `the chips pressed by a tap on ${where} of the arrow`).toEqual([]);
      await settled(page);
    }
  }

  // Show all comes up under the chips: a tap on its upper edge is its own.
  await chip(page, LAST).click();
  await expect(showAll(page)).toBeVisible();
  const all = await showAll(page).boundingBox();
  for (const kind of KINDS)
    expect((await areaOf(page, kind)).bottom, `the area of the ${kind.many} ends above Show all`).toBeLessThanOrEqual(all.y);
  expect(await chipAt(page, all.x + all.width / 2, all.y + 1), "a chip at the upper edge of Show all").toBeNull();
  await page.touchscreen.tap(all.x + all.width / 2, all.y + INSIDE);
  await expectAllShown(page);
  await expect(question(page)).toBeVisible();
  expectHealthyPage(page);
});

test("with a mouse a chip takes a click on itself and no further", async ({ page }, testInfo) => {
  test.skip(!!testInfo.project.use.hasTouch, "with a mouse only");
  await open(page);
  expect(await onTouchScreen(page), "the browser says the first pointer is a finger").toBe(false);
  for (const kind of KINDS) {
    const box = await chip(page, kind).boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    expect(await chipAt(page, x, y), `the chip at the middle of the ${kind.many}`).toBe(kind.key);
    for (const [side, px, py] of [
      ["above", x, box.y - 3],
      ["below", x, box.y + box.height + 3],
      ["left of", box.x - 3, y],
      ["right of", box.x + box.width + 3, y],
    ])
      expect(await chipAt(page, px, py), `a chip 3 px ${side} the ${kind.many}`).toBeNull();
  }
  // A click beside a chip goes to the panel, as it always did.
  const box = await chip(page, LAST).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y - 3);
  await expect(panelHeader(page)).toHaveAttribute("aria-expanded", "true");
  expect(await pressedKinds(page)).toEqual([]);
  expectHealthyPage(page);
});
