// The footer and the short row of links above the cards: the notice that this
// is not an official app (in the footer only, in the words of Wingsearch's
// footer), the links to the other card searches (checked as text, never
// loaded) and the accessibility basics. Runs at 1280x800 and 390x844; see
// playwright.config.mjs.
import { existsSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { test, expect, expectHealthyPage, keptInBrowser, KEPT_LANGUAGE, NOTHING_KEPT } from "./fixtures.mjs";
import count from "./count.site.mjs";
import ships from "./languages.site.mjs";
import { CODE, UNREAD, languageFile, languageList, madeUp, sayEnglishOnly, sayMoreLanguages, speak } from "./made-up-language.mjs";

const SITE = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;
const SITES = JSON.parse(readFileSync(new URL("../src/footer/sites.json", import.meta.url), "utf8"));
const OWN = SITES.find((s) => s.id === SITE);
const SISTERS = SITES.filter((s) => s.id !== SITE);
// Sites that show rulings link the publisher's FAQ in the footer.
const HAS_RULINGS = existsSync(new URL("../src/rulings", import.meta.url));
// Wingsearch's line, with this site's game. No full stop, as there.
const NOTICE = `This is not an official Stonemaier Games app and has no official connection to ${OWN.game}`;

const cards = (page) => page.locator(".cards-container > *");
const note = (page) => page.getByRole("navigation", { name: "Other card searches", exact: true });
const footer = (page) => page.getByRole("contentinfo");
const searchBox = (page) => page.locator(".search-container input").first();

async function hrefs(links) {
  return links.evaluateAll((as) => as.map((a) => ({ text: a.textContent, href: a.getAttribute("href") })));
}

const expectedSisters = SISTERS.map((s) => ({ text: `${s.game} cards`, href: s.url }));

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
});

/** Scrolls until every card is shown, which is when the footer is drawn. */
async function toEndOfList(page) {
  for (let i = 0; i < 60 && (await footer(page).count()) === 0; i++) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  }
  await expect(footer(page)).toBeVisible();
}

test("the sister links are on screen at once", async ({ page }) => {
  const box = await note(page).boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height);
  const links = await hrefs(note(page).getByRole("link"));
  expect(links).toEqual(expectedSisters);
  expect(links.map((l) => l.href)).not.toContain(OWN.url);
  expect(SISTERS).toHaveLength(3);
  expectHealthyPage(page);
});

test("the notice stands in the footer and nowhere above the cards", async ({ page }) => {
  // The first screen: the footer is not drawn yet, and nothing on the page
  // says it, the row of links above the cards included.
  const anyNotice = page.getByText(/not an official/i);
  await expect(footer(page)).toHaveCount(0);
  await expect(note(page)).toBeVisible();
  await expect(note(page)).not.toContainText(/official/i);
  await expect(anyNotice).toHaveCount(0);
  // After the last card: said once, in the footer.
  await toEndOfList(page);
  const notice = footer(page).getByText(NOTICE, { exact: true });
  await expect(notice).toBeVisible();
  await expect(anyNotice).toHaveCount(1);
  const last = await cards(page).last().boundingBox();
  const line = await notice.boundingBox();
  expect(line.y).toBeGreaterThan(last.y + last.height);
  // As on Wingsearch: a plain line of its own in the footer's own type, the
  // last one before what the site keeps for a language, where it has
  // languages, and the link to the settings. (On the published site, where
  // visits are counted without cookies, the count's line stands right after
  // the notice: e2e/count.spec.mjs.)
  const style = await notice.evaluate((el) => {
    const own = getComputedStyle(el);
    const foot = getComputedStyle(el.closest("footer"));
    return {
      display: own.display,
      weight: own.fontWeight,
      decoration: own.textDecorationLine,
      likeTheFooter: own.fontSize === foot.fontSize && own.color === foot.color && own.fontFamily === foot.fontFamily,
      emphasis: el.querySelectorAll("strong, b, em, a").length,
    };
  });
  expect(style).toEqual({ display: "block", weight: "400", decoration: "none", likeTheFooter: true, emphasis: 0 });
  const after = notice.locator("xpath=following-sibling::*");
  await expect(after).toHaveText([...(ships.switch ? [KEPT_LANGUAGE] : []), /Analytics choice$/]);
  await expect(after.last().getByRole("button", { name: "Analytics choice" })).toBeVisible();
  expectHealthyPage(page);
});

test("the footer waits for the end of the list, then follows the last card", async ({ page }) => {
  await expect(footer(page)).toHaveCount(0);
  await toEndOfList(page);
  const last = await cards(page).last().boundingBox();
  const foot = await footer(page).boundingBox();
  expect(foot.y).toBeGreaterThan(last.y + last.height);
  expectHealthyPage(page);
});

test("an empty search shows the whole footer", async ({ page }) => {
  await searchBox(page).fill("qqzzxxvv");
  await expect(cards(page)).toHaveCount(0);
  const foot = footer(page);
  await expect(foot).toBeVisible();
  await expect(foot.getByText(NOTICE, { exact: true })).toBeVisible();
  await expect(foot).toContainText(`fan-made card search for ${OWN.game}`);
  await expect(foot.getByRole("link", { name: `${OWN.game} page on stonemaiergames.com` })).toHaveAttribute("href", OWN.gamePage);
  const faq = foot.getByRole("link", { name: `${OWN.game} rules and FAQ page` });
  if (HAS_RULINGS) await expect(faq).toHaveAttribute("href", OWN.faq);
  else await expect(faq).toHaveCount(0);
  await expect(foot.getByRole("link", { name: "Source code on GitHub" })).toHaveAttribute("href", OWN.source);
  await expect(foot.getByRole("link", { name: "Report a wrong card" })).toHaveAttribute("href", `${OWN.source}/issues`);
  const sisters = await hrefs(foot.getByRole("navigation").getByRole("link"));
  expect(sisters).toEqual(expectedSisters);
  // No link in the footer or the note points at this site itself.
  const all = await hrefs(page.locator(".site-footer a, .site-note a"));
  expect(all.map((l) => l.href)).not.toContain(OWN.url);
  expectHealthyPage(page);
});

test("footer links show a visible focus ring", async ({ page }) => {
  await searchBox(page).fill("qqzzxxvv");
  await expect(footer(page)).toBeVisible();
  const link = footer(page).getByRole("link").first();
  // Tab from the element just before the link, so focus comes from the keyboard.
  await link.evaluate((a) => {
    const before = document.createElement("button");
    before.id = "focus-start";
    a.before(before);
    before.focus();
  });
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  const outline = await link.evaluate((a) => {
    const s = getComputedStyle(a);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThanOrEqual(2);
});

// ---- A sister link stays whole where the row wraps

// The row above the cards holds the links to the sister sites and, at its
// far end, the language picker, and it wraps on a phone. A link that is
// broken between its words is not what lies at the middle of its own box,
// so a press there misses it; the site's stylesheet keeps each link on one
// line. Tried from the narrowest phone to a desk, on a first visit, with the
// question about analytics still on the page, in English and in the tests'
// made-up language, whose letters are wide and may be parted anywhere
// (e2e/made-up-language.mjs).
const WIDTHS = [320, 340, 360, 375, 390, 412, 430, 1280];

/** The row above the cards: of each sister link its text, the lines it
 * takes, whether its box is one line high, whether the link is what lies at
 * the middle of that box and whether it lies on the picker; and whether the
 * page scrolls sideways. */
const rowAbove = (page) =>
  page.evaluate(() => {
    const picker = document.querySelector(".page-bar .language-button")?.getBoundingClientRect();
    const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return {
      links: [...document.querySelectorAll(".page-bar .site-note a")].map((link) => {
        const box = link.getBoundingClientRect();
        // A link's pieces (the game's name, the words after it) have a box
        // each: on one line they stand at one height.
        const parts = [...link.getClientRects()].filter((part) => part.width > 0);
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return {
          text: link.textContent,
          lines: new Set(parts.map((part) => Math.round(part.top))).size,
          oneLineHigh: box.height < 1.5 * Math.max(...parts.map((part) => part.height)),
          atItsMiddle: top === link || link.contains(top),
          onThePicker: !!picker && parts.some((part) => meet(part, picker)),
        };
      }),
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

for (const language of [null, CODE]) {
  test(`a sister link above the cards is one line high and lies at its own middle from 320 px wide to a desk, in ${language ? "a language with long words" : "English"}`, async ({ page }) => {
    if (language) {
      await speak(page, { file: languageFile() });
      await page.goto(`./?lang=${language}`);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
    }
    const words = language ? madeUp("{game} cards") : "{game} cards";
    const whole = SISTERS.map((s) => ({ text: words.replace("{game}", s.game), lines: 1, oneLineHigh: true, atItsMiddle: true, onThePicker: false }));
    const { height } = page.viewportSize();
    const seen = {};
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height });
      // A first visit: the question is on the page, and the picker in the row.
      await expect(page.locator(".consent-banner")).toBeVisible();
      await expect(page.locator(".page-bar .language-button")).toHaveCount(ships.switch ? 1 : 0);
      await page.locator(".page-bar").scrollIntoViewIfNeeded();
      seen[`${width} px`] = await rowAbove(page);
    }
    // Every width at once: a failure shows each width at which something
    // was wrong, by name, with what was read there.
    const wrong = Object.entries(seen).filter(([, row]) => !isDeepStrictEqual(row, { links: whole, sideways: false }));
    expect(Object.fromEntries(wrong)).toEqual({});
    expectHealthyPage(page);
  });
}

// ---- A link of the footer stays whole where its line wraps

// The footer links the sister sites once more, and its last line holds two
// links and the button that asks about analytics again. Each of them stays
// whole where its line wraps, as in the row above the cards and for the same
// reason; in the footer each is a box of its own, which goes to the next
// line as a whole (src/footer/Footer.css). One that is longer than the
// footer's line cannot be whole: it breaks inside its box, is still what
// lies at the middle of it, and the page does not scroll sideways for it.
// A link inside a sentence wraps with the sentence and is not read here.
// Tried at the same widths, on a first visit, under a short list, so that
// the footer is on the page at once.

/** The footer: of each link to a sister site and of each link or button of
 * the last line its text, the lines its words take, whether its box is one
 * line high, whether it is what lies at the middle of that box and whether
 * its words fit the footer's line at all; and whether the page scrolls
 * sideways. */
const footerLinks = (page) =>
  page.evaluate(() => {
    const foot = document.querySelector("footer.site-footer");
    const style = getComputedStyle(foot);
    // The footer's room for a line of text.
    const line = foot.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const read = (link) => {
      // Read at the middle of the window's height: a point outside the
      // window has nothing on top of it.
      link.scrollIntoView({ block: "center" });
      const box = link.getBoundingClientRect();
      // The lines of the words, not of the link's box: a box of its own
      // with two lines in it is one box.
      const words = document.createRange();
      words.selectNodeContents(link);
      const parts = [...words.getClientRects()].filter((part) => part.width > 0);
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      // The words on one line: a copy that may not wrap, beside the link.
      const copy = link.cloneNode(true);
      copy.style.cssText = "position: absolute; visibility: hidden; display: inline-block; white-space: nowrap";
      link.parentElement.append(copy);
      const onOneLine = copy.getBoundingClientRect().width;
      copy.remove();
      return {
        text: link.textContent,
        lines: new Set(parts.map((part) => Math.round(part.top))).size,
        oneLineHigh: box.height < 1.5 * Math.max(...parts.map((part) => part.height)),
        atItsMiddle: top === link || link.contains(top),
        fitsTheLine: onOneLine <= line,
      };
    };
    return {
      sisters: [...foot.querySelectorAll("nav a")].map(read),
      lastLine: [...foot.querySelectorAll(":scope > p:last-child > a, :scope > p:last-child > button")].map(read),
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

for (const language of [null, CODE]) {
  test(`a link to a sister site in the footer and a link of its last line are one line high and lie at their own middle from 320 px wide to a desk, in ${language ? "a language with long words" : "English"}`, async ({ page }) => {
    if (language) await speak(page, { file: languageFile() });
    await page.goto(`./?${count.short}${language ? `&lang=${language}` : ""}`);
    if (language) await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(footer(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const say = (text) => (language ? madeUp(text) : text);
    const whole = (text) => ({ text, lines: 1, oneLineHigh: true, atItsMiddle: true, fitsTheLine: true });
    const sisters = SISTERS.map((s) => whole(say("{game} cards").replace("{game}", s.game)));
    const lastLine = ["Source code on GitHub", "Report a wrong card", "Analytics choice"].map(say);
    const { height } = page.viewportSize();
    const seen = {};
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height });
      // A first visit: the question is on the page.
      await expect(page.locator(".consent-banner")).toBeVisible();
      seen[`${width} px`] = await footerLinks(page);
    }
    // Every width at once, as above. A link of the last line that is longer
    // than the footer's line is asked only to lie at its own middle.
    const right = (read) => ({
      sisters,
      lastLine: lastLine.map((text, i) => (read.lastLine[i]?.fitsTheLine === false ? { ...read.lastLine[i], text, atItsMiddle: true } : whole(text))),
      sideways: false,
    });
    const wrong = Object.entries(seen).filter(([, read]) => !isDeepStrictEqual(read, right(read)));
    expect(Object.fromEntries(wrong)).toEqual({});
    expectHealthyPage(page);
  });
}

// ---- What is kept for a language

// On a site that has languages besides English a visitor's choice of one is
// kept in the browser (src/i18n/visitor.js), and the footer says so in one
// line, where it speaks of counting and of the settings. These tests run
// with the tests' made-up languages, whatever the site ships.
const SITE_ANSWER = `${SITE}.analytics-choice`;
const SITE_LANGUAGE = `${SITE}.language`;
const keptLine = (page, text = KEPT_LANGUAGE) => footer(page).getByText(text, { exact: true });
const withLanguages = async (page) => {
  await sayMoreLanguages(page);
  await speak(page, { file: languageFile(), languages: languageList() });
};
// A view whose list is short, so the footer is on the page at once.
const shortList = async (page) => {
  await page.goto(`./?${count.short}`);
  await expect(footer(page)).toBeVisible();
};
const pickInPicker = async (page, code) => {
  await expect(page.locator(".language-button")).toHaveCount(1);
  await page.locator(".language-button").click();
  const row = page.locator(`.language-panel .language-all .language-row[data-code="${code}"]`);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page.locator("html")).toHaveAttribute("lang", code);
};

test("on a first visit to a site with languages the footer says what is kept for one, in a line of its own that nothing covers", async ({ page }) => {
  await withLanguages(page);
  for (const size of [{ width: 1280, height: 800 }, { width: 1000, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await shortList(page);
    const where = `at ${size.width}x${size.height}`;
    // The question about analytics is unanswered and on the page.
    await expect(page.locator(".consent-banner")).toBeVisible();
    const line = keptLine(page);
    await expect(line, where).toHaveCount(1);
    // After the notice, before the line with the links, as the count's line is.
    await expect(footer(page).locator(".site-notice ~ *"), where).toHaveText([KEPT_LANGUAGE, /Analytics choice$/]);
    await line.scrollIntoViewIfNeeded();
    const seen = await line.evaluate((p) => {
      const box = p.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      const [own, foot] = [getComputedStyle(p), getComputedStyle(p.closest("footer"))];
      return {
        tag: p.tagName,
        atItsMiddle: top === p,
        inTheWindow: box.left >= 0 && box.right <= window.innerWidth,
        likeTheFooter: own.fontSize === foot.fontSize && own.color === foot.color && own.fontWeight === "400",
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(seen, where).toEqual({ tag: "P", atItsMiddle: true, inTheWindow: true, likeTheFooter: true, sideways: false });
  }
  expectHealthyPage(page);
});

test("a site whose page does not say it has languages keeps nothing for one, and its footer has no such line", async ({ page }) => {
  await sayEnglishOnly(page);
  await shortList(page);
  await expect(footer(page).getByText(NOTICE, { exact: true })).toBeVisible();
  await expect(keptLine(page)).toHaveCount(0);
  await expect(footer(page).getByText(/language/i)).toHaveCount(0);
  // Control: the same page with the line that says it has languages.
  await withLanguages(page);
  await shortList(page);
  await expect(keptLine(page)).toHaveCount(1);
});

test("what the footer says of a kept language is so: one name in this browser's storage, nothing asked of another host, gone with the site's data", async ({ page, context }) => {
  await withLanguages(page);
  await shortList(page);
  await expect(keptLine(page)).toHaveCount(1);
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
  // A choice, and then an answer to the question: until the answer nothing
  // is kept, and the address holds the choice.
  await pickInPicker(page, UNREAD);
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
  expect(new URL(page.url()).searchParams.get("lang")).toBe(UNREAD);
  await page.locator(".consent-banner .consent-choice").nth(1).click();
  await expect(page.locator(".consent-banner")).toHaveCount(0);
  // "Kept nowhere but in this browser": one name beside the answer's, no cookie, no other store.
  await expect.poll(async () => (await keptInBrowser(page)).localStorage.length).toBe(2);
  const kept = await keptInBrowser(page);
  expect({ ...kept, localStorage: [...kept.localStorage].sort() }).toEqual({ ...NOTHING_KEPT, localStorage: [SITE_ANSWER, SITE_LANGUAGE].sort() });
  expect(await page.evaluate((name) => localStorage.getItem(name), SITE_LANGUAGE)).toBe(UNREAD);
  await expect.poll(() => new URL(page.url()).searchParams.get("lang")).toBe(null);
  // The line is still there, in the language chosen.
  await expect(keptLine(page, madeUp(KEPT_LANGUAGE))).toHaveCount(1);
  // The choice holds through a reload.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", UNREAD);
  // "The site sends it to no one else": nothing was asked of another host.
  expect(context.elsewhere).toEqual([]);
  // "Clearing this site's data in the browser removes what was kept": the
  // browser's own clearing, and the site is English again and asks again.
  const { origin } = new URL(page.url());
  await (await context.newCDPSession(page)).send("Storage.clearDataForOrigin", { origin, storageTypes: "all" });
  await page.reload();
  await expect(footer(page)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".consent-banner")).toBeVisible();
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
  expectHealthyPage(page);
  // A control for "nothing was asked of another host": a request that does
  // carry the language to another host is stopped by this suite and is on
  // that list. So the list was empty above because the page asked nothing,
  // and it has stayed empty through the clearing and the reload.
  const told = `https://elsewhere.example/?lang=${UNREAD}`;
  await page.evaluate((address) => fetch(address, { mode: "no-cors" }).catch(() => {}), told);
  await expect.poll(() => context.elsewhere).toEqual([told]);
});

test("in a browser that refuses to keep anything a choice lasts for the visit, and the footer's line is still so", async ({ page }) => {
  // As a private window or a full store does: writing throws.
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("refused", "QuotaExceededError");
    };
  });
  await withLanguages(page);
  await shortList(page);
  await page.locator(".consent-banner .consent-choice").nth(1).click();
  await pickInPicker(page, UNREAD);
  // Shown, and kept nowhere: not in this browser either.
  await expect(keptLine(page, madeUp(KEPT_LANGUAGE))).toHaveCount(1);
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
  await page.reload();
  await expect(footer(page)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await keptInBrowser(page)).toEqual(NOTHING_KEPT);
});

// WCAG relative luminance and contrast ratio.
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

/** Lowest contrast between the text colour and any pixel behind the text. */
async function worstContrast(page, locator) {
  const textColour = await locator.evaluate((el) =>
    getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number)
  );
  // Hide the text and take a picture of what is behind it, inside the
  // rounded corners.
  await page.addStyleTag({
    content: ".site-footer *, .site-footer, .site-note *, .site-note { color: transparent !important; text-decoration-color: transparent !important; }",
  });
  const box = await locator.boundingBox();
  const inset = 4;
  const png = await page.screenshot({
    clip: { x: box.x + inset, y: box.y + inset, width: box.width - 2 * inset, height: box.height - 2 * inset },
  });
  const pixels = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, img.width, img.height).data;
    const seen = new Set();
    for (let i = 0; i < data.length; i += 4) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    return [...seen].map((s) => s.split(",").map(Number));
  }, png.toString("base64"));
  return Math.min(...pixels.map((p) => contrast(p, textColour)));
}

test("the footer's and the links' text keep a contrast of at least 4.5:1", async ({ page }) => {
  const noteRatio = await worstContrast(page, note(page));
  await page.reload();
  await searchBox(page).fill("qqzzxxvv");
  await expect(footer(page)).toBeVisible();
  const footerRatio = await worstContrast(page, footer(page));
  test.info().annotations.push({ type: "lowest contrast", description: `links ${noteRatio.toFixed(2)}, footer ${footerRatio.toFixed(2)}` });
  expect(noteRatio).toBeGreaterThanOrEqual(4.5);
  expect(footerRatio).toBeGreaterThanOrEqual(4.5);
});

test("the footer and the links wrap at 320 px without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await searchBox(page).fill("qqzzxxvv");
  await expect(footer(page)).toBeVisible();
  for (const el of [note(page), footer(page)]) {
    const box = await el.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    const overflow = await el.evaluate((e) => e.scrollWidth - e.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
