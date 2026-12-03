// Name suggestions (src/suggest/suggest.mjs) in the real build: a misspelt
// name shows the closest fish under a note saying it is a guess; a search that
// finds something, or nothing close to any name, is as it was. Runs at
// 1280x800 and 390x844.
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

const cards = (page) => page.locator(".cards-container .card");
const titles = (page) => cards(page).locator(".title");
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });
const note = (page) => page.locator(".suggestion-note");
const groupCounter = (page, alt) =>
  page.locator(".search-count").filter({ has: page.getByAltText(alt, { exact: true }) });
const openFilters = (page) => page.locator("#panel1-header").getByTestId("ExpandMoreIcon").click();
const chip = (page, group, name) =>
  page.getByRole("group", { name: new RegExp(`^${group}`) }).getByRole("button", { name: new RegExp(`^${name} \\(`) });

const ANGLERFISH = ["Abyssal Anglerfish", "Humpback Anglerfish", "Prickly Anglerfish", "Fanfin Anglerfish"];

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.tags.includes("@own-address")) return;
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
});

test("a misspelt fish shows the closest names under a note", async ({ page }) => {
  await searchBox(page).fill("anglerfsh");
  await expect(note(page)).toHaveText("Nothing matches “anglerfsh”. Showing the closest names instead.");
  await expect(note(page)).toHaveAttribute("role", "status");
  // Closest first; all four are one letter away, so in number order.
  await expect(titles(page)).toHaveText(ANGLERFISH);
  // The counters count what is shown: Fanfin Anglerfish is a starter.
  await expect(groupCounter(page, "Cards")).toHaveText("3");
  await expect(groupCounter(page, "Starters")).toHaveText("1");
  expectHealthyPage(page);
});

test("a search that finds something shows no note", async ({ page }) => {
  await searchBox(page).fill("anglerfish");
  await expect(cards(page)).toHaveCount(4);
  await expect(note(page)).toHaveCount(0);
});

test("a search with no name near it stays empty, without a note", async ({ page }) => {
  await searchBox(page).fill("xylophone");
  await expect(cards(page)).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
  await expect(groupCounter(page, "Cards")).toHaveText("0");
  expectHealthyPage(page);
});

test("a guess is never a fish the filters remove", { tag: "@own-address" }, async ({ page }) => {
  // Only Sharks & Reefs: the two base game anglerfish are not offered.
  await page.goto("./?q=anglerfsh&expansion=sr");
  await expect(note(page)).toBeVisible();
  await expect(titles(page)).toHaveText(["Prickly Anglerfish", "Fanfin Anglerfish"]);
});

test("a text whose matches the filters remove is not a typo", { tag: "@own-address" }, async ({ page }) => {
  // "dive" is in the text of Sharks & Reefs fish only. With only the base
  // game on the list is empty, and Live Sharksucker, one letter from "dive",
  // is not offered.
  await page.goto("./?q=dive&expansion=base");
  await expect(searchBox(page)).toHaveValue("dive");
  await expect(groupCounter(page, "Cards")).toHaveText("0");
  await expect(cards(page)).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
});

test("the guesses follow the Has rulings switch", async ({ page }) => {
  // The six closest names to "shrak" are sharks without rulings; with the
  // switch on, the closest one with rulings is shown instead, and the
  // switch's count says so before it is switched on.
  await searchBox(page).fill("shrak");
  await expect(cards(page)).toHaveCount(6);
  await expect(page.locator(".rulings-filter")).toHaveText("Has rulings (1)");
  await page.getByRole("checkbox", { name: /^Has rulings/ }).check();
  await expect(titles(page)).toHaveText(["Live Sharksucker"]);
  await expect(note(page)).toBeVisible();
  await expect(page.locator(".rulings-filter")).toHaveText("Has rulings (1)");
});

test("a shared link with a typo shows the same guesses, and Back and Forward work as before", { tag: "@own-address" }, async ({ page }) => {
  await page.goto("./?q=anglerfsh");
  await expect(searchBox(page)).toHaveValue("anglerfsh");
  await expect(note(page)).toBeVisible();
  await expect(titles(page)).toHaveText(ANGLERFISH);

  // A filter is one Back step; the guesses follow it both ways.
  await openFilters(page);
  await chip(page, "Expansion", "Base game").click();
  await expect(page).toHaveURL(/\?q=anglerfsh&expansion=sr$/);
  await expect(titles(page)).toHaveText(["Prickly Anglerfish", "Fanfin Anglerfish"]);
  await page.goBack();
  await expect(page).toHaveURL(/\?q=anglerfsh$/);
  await expect(titles(page)).toHaveText(ANGLERFISH);
  await page.goForward();
  await expect(titles(page)).toHaveText(["Prickly Anglerfish", "Fanfin Anglerfish"]);
  await expect(note(page)).toBeVisible();
  expectHealthyPage(page);
});
