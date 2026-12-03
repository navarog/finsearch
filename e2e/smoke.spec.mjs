// Smoke tests for the production build. They run at 1280x800 ("desktop") and
// 390x844 ("phone"); see playwright.config.mjs.
import { test, expect, expectHealthyPage, imagesSettled } from "./fixtures.mjs";

const cards = (page) => page.locator(".cards-container .card");
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });
const groupCounter = (page, alt) =>
  page.locator(".search-count").filter({ has: page.getByAltText(alt, { exact: true }) });
const openFilters = (page) => page.locator("#panel1-header").getByTestId("ExpandMoreIcon").click();

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
});

test("the page is not blank and cards render", async ({ page, context }) => {
  await expect(page).toHaveTitle("Finspan Card Search");
  await expect(searchBox(page)).toBeVisible();
  // The first 30 cards are shown; infinite scroll adds more later.
  await expect(cards(page)).toHaveCount(30);
  await expect(groupCounter(page, "Cards")).toHaveText("200");
  await expect(groupCounter(page, "Starters")).toHaveText("15");
  await imagesSettled(page);
  // The analytics tag is in the page; the request was blocked, not sent.
  expect(context.analyticsBlocked.length).toBeGreaterThan(0);
  expectHealthyPage(page);
});

test("a search finds a known card", async ({ page }) => {
  await searchBox(page).fill("Abyssal Anglerfish");
  await expect(cards(page).first().locator(".title")).toHaveText("Abyssal Anglerfish");
  expectHealthyPage(page);
});

test("a nonsense search shows no cards and zero counts", async ({ page }) => {
  // The site has no "no results" message; the empty state is an empty list
  // with both counters at 0.
  await searchBox(page).fill("qqzzxxvv");
  await expect(cards(page)).toHaveCount(0);
  await expect(groupCounter(page, "Cards")).toHaveText("0");
  await expect(groupCounter(page, "Starters")).toHaveText("0");
  expectHealthyPage(page);
});

test("the tag filter narrows the list to bioluminescent fish", async ({ page }) => {
  await openFilters(page);
  await page.locator(".tags-row").getByAltText("Bioluminescent").click();
  // 27 cards in cards.json have the Bioluminescent tag: 22 main, 5 starters.
  await expect(groupCounter(page, "Cards")).toHaveText("22");
  await expect(groupCounter(page, "Starters")).toHaveText("5");
  await expect(cards(page)).toHaveCount(27);
  const tagged = await cards(page)
    .locator(".title")
    .evaluateAll((titles) => titles.filter((t) => t.querySelector("img[alt='Bioluminescent']")).length);
  expect(tagged).toBe(27);
  expectHealthyPage(page);
});

test("the expansion filter narrows the list to the base game", async ({ page }) => {
  await openFilters(page);
  await expect(page.locator(".expansion-filter").first()).toHaveText("Base (135)");
  await page.locator(".expansion-filter", { hasText: "S&R" }).click();
  await expect(groupCounter(page, "Cards")).toHaveText("125");
  await expect(groupCounter(page, "Starters")).toHaveText("10");
  await expect(cards(page).locator(".expansion-logo")).toHaveCount(0);
  expectHealthyPage(page);
});

test("a card's details are readable", async ({ page }) => {
  await searchBox(page).fill("Abyssal Anglerfish");
  const card = cards(page).first();
  await expect(card.locator(".title")).toHaveText("Abyssal Anglerfish");
  await expect(card.locator(".latin")).toHaveText("Melanocetus murrayi");
  await expect(card.locator(".points")).toHaveText("2");
  await expect(card.locator(".length")).toHaveText("12 cm");
  await expect(card.locator(".ability")).toContainText("GAME END:");
  await expect(card.locator(".description")).toContainText("deepsea blackdevil");
  await expect(card.locator("img.silhouette")).toBeVisible();
  await imagesSettled(page);
  const broken = await card
    .locator("img")
    .evaluateAll((imgs) => imgs.filter((i) => !i.naturalWidth).map((i) => i.alt));
  expect(broken, "card images that did not load").toEqual([]);
  // The card fits inside the window, so nothing is cut off on a phone.
  const box = await card.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expectHealthyPage(page);
});

test("scrolling down loads more cards", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => cards(page).count()).toBeGreaterThan(30);
  expectHealthyPage(page);
});
