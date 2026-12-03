// Smoke tests for the production build. They run at 1280x800 ("desktop") and
// 390x844 ("phone"); see playwright.config.mjs.
import { test, expect, expectHealthyPage, imagesSettled, openFilters } from "./fixtures.mjs";

const cards = (page) => page.locator(".cards-container .card");
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });
const groupCounter = (page, alt) =>
  page.locator(".search-count").filter({ has: page.getByAltText(alt, { exact: true }) });

// Tests tagged @own-address open their own URL instead of the home page.
test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.tags.includes("@own-address")) return;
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
  // Nothing asks Google for anything until the visitor accepts (e2e/consent.spec.mjs).
  expect(context.analyticsBlocked).toEqual([]);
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

// The filter panel: each section is a group of chips (toggle buttons), named
// by its label, and each chip is named by its value and count.
const filterGroup = (page, label) => page.getByRole("group", { name: new RegExp(`^${label}`) });
const chip = (page, group, name) =>
  filterGroup(page, group).getByRole("button", { name: new RegExp(`^${name} \\(`) });

test("the tag filter narrows the list to bioluminescent fish", async ({ page }) => {
  await openFilters(page);
  const bioluminescent = chip(page, "Tags", "Bioluminescent");
  await expect(bioluminescent).toHaveText("Bioluminescent (27)");
  await expect(bioluminescent).toHaveAttribute("aria-pressed", "false");
  await bioluminescent.click();
  await expect(bioluminescent).toHaveAttribute("aria-pressed", "true");
  // 27 cards in cards.json have the Bioluminescent tag: 22 main, 5 starters.
  await expect(groupCounter(page, "Cards")).toHaveText("22");
  await expect(groupCounter(page, "Starters")).toHaveText("5");
  await expect(cards(page)).toHaveCount(27);
  const tagged = await cards(page)
    .locator(".title")
    .evaluateAll((titles) => titles.filter((t) => t.querySelector("img[alt='Bioluminescent']")).length);
  expect(tagged).toBe(27);
  // The address follows the click a moment later, so wait for it.
  await expect.poll(() => new URL(page.url()).searchParams.get("tags")).toBe("Bioluminescent");
  expectHealthyPage(page);
});

test("the expansion filter narrows the list to the base game", async ({ page }) => {
  await openFilters(page);
  await expect(chip(page, "Expansion", "Base game")).toHaveText("Base game (135)");
  const sharksAndReefs = chip(page, "Expansion", "Sharks & Reefs");
  await expect(sharksAndReefs).toHaveText("Sharks & Reefs (80)");
  await sharksAndReefs.click();
  await expect(sharksAndReefs).toHaveAttribute("aria-pressed", "false");
  await expect(groupCounter(page, "Cards")).toHaveText("125");
  await expect(groupCounter(page, "Starters")).toHaveText("10");
  await expect(cards(page).locator(".expansion-logo")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.get("expansion")).toBe("base");
  expectHealthyPage(page);
});

test("a shared link opens with its filters and sorting", { tag: "@own-address" }, async ({ page }) => {
  await page.goto("./?zone=twilight&sort=points&order=desc");
  await expect(cards(page).first()).toBeVisible();
  // 108 entries live in the twilight zone: 98 main cards, 9 starters and 1
  // forage fish.
  await expect(groupCounter(page, "Cards")).toHaveText("98");
  await expect(groupCounter(page, "Starters")).toHaveText("9");
  await openFilters(page);
  await expect(chip(page, "Zone", "Twilight")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "Zone", "Sunlight")).toHaveAttribute("aria-pressed", "false");
  await expect(chip(page, "Zone", "Midnight")).toHaveAttribute("aria-pressed", "false");
  await expect(filterGroup(page, "Sort by").getByRole("button", { name: "Points" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(page.getByRole("button", { name: "Sort order: descending" })).toBeVisible();
  // The cards shown live in the twilight zone, highest points first.
  await expect(cards(page)).toHaveCount(30);
  const shown = await cards(page).evaluateAll((list) =>
    list.map((card) => ({
      points: Number(card.querySelector(".points")?.textContent),
      twilight: !!card.querySelector(".zones img[alt='Dusk']"),
    }))
  );
  expect(shown.every((card) => card.twilight)).toBe(true);
  const points = shown.map((card) => card.points);
  expect(points[0]).toBe(12);
  expect(points).toEqual([...points].sort((a, b) => b - a));
  // The address keeps the view, so it can be shared again.
  const params = new URL(page.url()).searchParams;
  expect([params.get("zone"), params.get("sort"), params.get("order")]).toEqual(["twilight", "points", "desc"]);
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
