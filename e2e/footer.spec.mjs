// The footer and the short note above the cards: the disclaimer, the links
// to the other card searches (checked as text, never loaded) and the
// accessibility basics. Runs at 1280x800 and 390x844; see playwright.config.mjs.
import { existsSync, readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

const SITE = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;
const SITES = JSON.parse(readFileSync(new URL("../src/footer/sites.json", import.meta.url), "utf8"));
const OWN = SITES.find((s) => s.id === SITE);
const SISTERS = SITES.filter((s) => s.id !== SITE);
// Sites that show rulings link the publisher's FAQ in the footer.
const HAS_RULINGS = existsSync(new URL("../src/rulings", import.meta.url));
const DISCLAIMER = "This is not an official Stonemaier product.";

const cards = (page) => page.locator(".cards-container > *");
const note = (page) => page.getByRole("complementary", { name: "About this site" });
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

test("the disclaimer and the sister links are on screen at once", async ({ page }) => {
  await expect(note(page)).toContainText(DISCLAIMER);
  const box = await note(page).boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height);
  const links = await hrefs(note(page).getByRole("link"));
  expect(links).toEqual(expectedSisters);
  expect(links.map((l) => l.href)).not.toContain(OWN.url);
  expect(SISTERS).toHaveLength(3);
  expectHealthyPage(page);
});

test("the footer waits for the end of the list, then follows the last card", async ({ page }) => {
  await expect(footer(page)).toHaveCount(0);
  // Scroll until every card is shown.
  for (let i = 0; i < 60 && (await footer(page).count()) === 0; i++) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  }
  await expect(footer(page)).toBeVisible();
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
  await expect(foot).toContainText(DISCLAIMER);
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

test("footer and note text keep a contrast of at least 4.5:1", async ({ page }) => {
  const noteRatio = await worstContrast(page, note(page));
  await page.reload();
  await searchBox(page).fill("qqzzxxvv");
  await expect(footer(page)).toBeVisible();
  const footerRatio = await worstContrast(page, footer(page));
  test.info().annotations.push({ type: "lowest contrast", description: `note ${noteRatio.toFixed(2)}, footer ${footerRatio.toFixed(2)}` });
  expect(noteRatio).toBeGreaterThanOrEqual(4.5);
  expect(footerRatio).toBeGreaterThanOrEqual(4.5);
});

test("the footer and the note wrap at 320 px without sideways scrolling", async ({ page }) => {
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
