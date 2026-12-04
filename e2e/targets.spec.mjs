// What a finger can hit and what a screen reader can name: the source links in
// the rulings dialog and the button that clears the search. Runs at 1280x800 and 390x844.
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

// WCAG 2.2 "Target Size (Minimum)": 24 by 24 CSS pixels, or that much room.
const MIN = 24;

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".rulings-badge").first()).toBeVisible();
});

test("each source link in the rulings dialog is 24 px high or has that much room", async ({ page }) => {
  // The first card with rulings; on today's data it has more than one source.
  await page.locator(".rulings-badge").first().click();
  const links = page.getByRole("dialog").locator(".rulings-sources a");
  await expect(links.first()).toBeVisible();
  const boxes = [];
  for (const link of await links.all()) boxes.push(await link.boundingBox());
  expect(boxes.length, "source links in the dialog").toBeGreaterThan(1);
  boxes.forEach((box, i) => {
    if (box.height >= MIN) return;
    // Otherwise the nearest other link must be at least 24 px away.
    const gaps = boxes
      .filter((_, j) => j !== i)
      .map((other) => {
        const dx = Math.max(other.x - (box.x + box.width), box.x - (other.x + other.width), 0);
        const dy = Math.max(other.y - (box.y + box.height), box.y - (other.y + other.height), 0);
        return Math.hypot(dx, dy);
      });
    const nearest = Math.min(...gaps);
    expect(nearest, `link ${i + 1} is ${box.height.toFixed(1)} px high; room to the next link`).toBeGreaterThanOrEqual(MIN);
  });
  expectHealthyPage(page);
});

test("the button that clears the search has a name", async ({ page }) => {
  const box = page.getByRole("textbox", { name: "Search the cards" });
  await box.fill("anglerfish");
  // exact: the panel header around the field takes the names of what it holds.
  const clear = page.getByRole("button", { name: "Clear the search", exact: true });
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(box).toHaveValue("");
  await expect(clear).toHaveCount(0);
  expectHealthyPage(page);
});
