// The site serves its own fonts: a first visit asks no other host for anything (the analytics
// tag aside, which the fixtures block), and the card names are drawn in Barlow Condensed from a
// file on the site's own origin. Runs at 1280x800 and 390x844; see playwright.config.mjs.
// This is a local build, which counts nothing. On the published site a first visit asks one
// more host, the counter, for its count without cookies, and no other: e2e/count.spec.mjs
// holds that, with the request named.
import { test, expect, expectHealthyPage, ANALYTICS, runLaterTimers } from "./fixtures.mjs";

const cardName = ".cards-container .card .name .title";

test("a first visit to a local build asks no host but the site's own", async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const requests = [];
  page.on("request", (req) => requests.push(req.url()));
  // The page's timers are Playwright's, so runLaterTimers can run them ahead.
  await page.clock.install();
  await page.goto("./");
  await expect(page.locator(cardName).first()).toBeVisible();
  // Everything the first view asks for, now or in the next ten seconds of
  // the page's time, has been asked for (see runLaterTimers).
  await runLaterTimers(page);
  await page.evaluate(() => document.fonts.ready);
  const elsewhere = requests.filter((url) => !url.startsWith(origin) && !ANALYTICS.test(url));
  expect(elsewhere, "requests to other hosts").toEqual([]);
  expectHealthyPage(page);
});

test("card names are drawn in Barlow Condensed from the site's own file", async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const fontRequests = [];
  page.on("request", (req) => {
    if (req.resourceType() === "font") fontRequests.push(req.url());
  });
  await page.goto("./");
  await expect(page.locator(cardName).first()).toBeVisible();
  const faces = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.family.replace(/["']/g, "") === "Barlow Condensed")
      .map((face) => face.status);
  });
  expect(faces, "Barlow Condensed faces in document.fonts").toContain("loaded");

  // Ask the browser which font it actually used for the first card name.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: cardName });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  expect(fonts.map((f) => [f.familyName, f.isCustomFont])).toEqual([["Barlow Condensed", true]]);

  // The only Barlow Condensed file the page loaded is the site's own.
  const own = fontRequests.filter((url) => /barlow-?condensed/i.test(url));
  expect(own.length, "Barlow Condensed font requests").toBe(1);
  expect(own[0].startsWith(origin), `${own[0]} is on ${origin}`).toBe(true);
  expect(fontRequests.filter((url) => !url.startsWith(origin)), "font files from other hosts").toEqual([]);
  expectHealthyPage(page);
});
