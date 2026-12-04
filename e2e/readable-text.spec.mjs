// The search panel's own text can be read: the field's label while the field
// is in use, and every label and button of the filter panel, as it opens and
// with every group cleared. "Can be read" is the contrast line of WCAG 2
// (4.5:1, or 3:1 for large text), worked out from the colours the browser
// computed; see contrast.mjs. Runs at 1280x800 and 390x844.
//
// The count chips beside the field and the faces of the cards are not looked
// at here. A button that cannot be pressed ("All" when everything is on) has
// no line to reach.
import { test, expect, expectHealthyPage, openFilters } from "./fixtures.mjs";
import { expectReadable } from "./contrast.mjs";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".cards-container > *").first()).toBeVisible();
});

const panel = (page) => page.locator("#panel1-content");
const texts = (rows) => rows.map((row) => row.text);

test("the search field's label can be read while the field is in use", async ({ page }) => {
  // The field with the layer that draws its text.
  const field = page.locator(".emoji-textfield-container");
  await field.locator("input").click();
  await expect(field.locator("label")).toHaveClass(/Mui-focused/);
  const empty = await expectReadable(field, "the empty field in use");
  expect(texts(empty), "what the empty field shows").toEqual(["Search the cards"]);

  await field.locator("input").pressSequentially("shark");
  const typed = await expectReadable(field, "the field with a search in it");
  expect(texts(typed).sort(), "what the field shows with a search in it").toEqual(["Search the cards", "shark"]);
  expectHealthyPage(page);
});

test("every text of the filter panel can be read as the panel opens", async ({ page }) => {
  await openFilters(page);
  const rows = await expectReadable(panel(page), "the filter panel as it opens");
  // What the reading must have met: a "Clear" that can be pressed, a hint
  // beside a group's name and a sorting that is not chosen.
  expect(rows.filter((row) => row.text === "Clear" && !row.disabled).length, "Clear buttons that can be pressed").toBeGreaterThan(0);
  expect(rows.filter((row) => row.element.includes("filter-hint")).length, "hints read").toBeGreaterThan(0);
  expect(texts(rows)).toContain("Name");
  expectHealthyPage(page);
});

test("every text of the filter panel can be read with every group cleared", async ({ page }) => {
  await openFilters(page);
  const clear = panel(page).locator(".filter-clear-all:not(:disabled)");
  for (let i = 0; i < 20 && (await clear.count()) > 0; i++) await clear.first().click();
  await expect(clear).toHaveCount(0);
  const rows = await expectReadable(panel(page), "the filter panel with every group cleared");
  expect(texts(rows), "the button that undoes it was read").toContain("Reset filters and sorting");
  expect(rows.filter((row) => row.text === "All" && !row.disabled).length, "All buttons that can be pressed").toBeGreaterThan(0);
  expect(rows.filter((row) => row.element.startsWith("button.type-filter") && !row.element.includes("active")).length, "switched-off chips read").toBeGreaterThan(10);
  expectHealthyPage(page);
});
