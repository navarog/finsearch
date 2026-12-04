// The count chips beside the search field (src/kinds/): a click on a chip
// shows its kind, in the number the chip showed; the way back; hiding one
// kind; a search whose matches are of a kind that is not in the list; the
// keyboard; what a screen reader hears; the address; the contrast of the
// chips' text; and every one of these controls on a first visit, with the
// analytics question still on the page. Runs at 1280x800 and 390x844, and the
// first visit at 1000x800 as well.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/count-chips.test.mjs pins it). What differs between the sites is in
// count-chips.site.mjs: the kinds, their words and the searches to try.
import site from "./count-chips.site.mjs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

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
      `${counted(kind.total, kind)}, hidden: show ${named(kind)} too`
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
 * The contrast of the text of `locator`'s elements against what is behind
 * it, as WCAG counts it: the text's colour with every opacity on the way up,
 * over the first solid background behind it.
 */
const contrasts = (locator) =>
  locator.evaluateAll((elements) => {
    const parse = (color) => {
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      return { r, g, b, a };
    };
    const over = (top, under) => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
      a: 1,
    });
    const luminance = ({ r, g, b }) => {
      const [R, G, B] = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * R + 0.7152 * G + 0.0722 * B;
    };
    // Every element that holds text of its own: the chip and its label. The
    // <title> of a drawn icon is the icon's name, not text on the screen.
    const withText = (element) =>
      [element, ...element.querySelectorAll("*")].filter(
        (node) =>
          !node.closest("svg") &&
          [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
      );
    return elements.flatMap(withText).map((element) => {
      const text = parse(getComputedStyle(element).color);
      const backgrounds = [];
      for (let node = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        text.a *= Number(style.opacity);
        const background = parse(style.backgroundColor);
        if (background.a > 0) backgrounds.push(background);
        if (background.a === 1) break;
      }
      const ground = backgrounds.reduceRight((under, top) => over(top, under), { r: 255, g: 255, b: 255, a: 1 });
      const [light, dark] = [luminance(ground), luminance(over(text, ground))].sort((a, b) => b - a);
      return { text: element.textContent.trim(), ratio: Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100 };
    });
  });

const ground = (locator) => locator.evaluate((element) => getComputedStyle(element).backgroundColor);

test("the text of the chips reaches 4.5:1 in every state", async ({ page }, testInfo) => {
  const check = async (state, locator = page.locator(".search-count")) => {
    await settled(page);
    for (const { text, ratio } of await contrasts(locator))
      expect(ratio, `"${text}", ${state}`).toBeGreaterThanOrEqual(4.5);
  };
  await open(page);
  await check("as the page opens");

  // After a click: some kinds are in the list and some are not.
  await chip(page, FIRST).click();
  await expect(page).toHaveURL(new RegExp(`[?&]${site.param}=`));
  await check("after a click on the first chip");
  await expect(shownLine(page)).not.toHaveText("");
  await check("the line under the chips", page.locator(".kinds-shown [role=status], .kinds-shown button"));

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

  // A chip that counts nothing, in and out of the list.
  await searchBox(page).fill(site.one.text);
  await expect(entries(page)).toHaveCount(site.one.kind === FIRST.key ? 1 : 0);
  await settled(page);
  expect(await ground(panelHeader(page)), "the header with the keyboard in the search field").not.toBe(plain);
  await check("after a search, the keyboard still in the search field");
  await open(page, `?find=${encodeURIComponent(site.one.text)}&${site.param}=${others(byKey(site.one.kind))[0].address}`);
  await expect(hiddenNote(page)).toBeVisible();
  await check("the note for an empty list", page.locator(".hidden-matches, .hidden-matches button"));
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
      // The pointer still rests on the chip, with its tooltip open.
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
