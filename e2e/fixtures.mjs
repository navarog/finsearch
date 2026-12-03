// Shared fixtures for the smoke tests.
//
// - Every browser context aborts requests to the analytics hosts, so a test run
//   never sends a hit. The live site's Google Analytics tag is in the build.
// - Every page records console errors, failed requests and error responses
//   for the site's own files, and anything that reached an analytics host.
//   `expectHealthyPage(page)` asserts all of these are empty.
import { test as base, expect } from "@playwright/test";

export const ANALYTICS = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/;

export const test = base.extend({
  context: async ({ context }, use) => {
    context.analyticsBlocked = [];
    await context.route(ANALYTICS, (route) => {
      context.analyticsBlocked.push(route.request().url());
      return route.abort();
    });
    await use(context);
  },
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    const own = (url) => url.startsWith(origin);
    const problems = { consoleErrors: [], ownFailures: [], analyticsSent: [] };
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      // The blocked analytics request logs "Failed to load resource"; that is ours.
      if (ANALYTICS.test(msg.location().url || "")) return;
      problems.consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => problems.consoleErrors.push(String(err)));
    page.on("requestfailed", (req) => {
      if (own(req.url())) problems.ownFailures.push(`${req.url()} ${req.failure()?.errorText}`);
    });
    page.on("response", (res) => {
      if (own(res.url()) && res.status() >= 400) problems.ownFailures.push(`${res.url()} ${res.status()}`);
    });
    page.on("requestfinished", (req) => {
      if (ANALYTICS.test(req.url())) problems.analyticsSent.push(req.url());
    });
    page.problems = problems;
    await use(page);
  },
});

/** Asserts no console errors, no broken own requests and no analytics hits. */
export function expectHealthyPage(page) {
  expect(page.problems.consoleErrors, "console errors").toEqual([]);
  expect(page.problems.ownFailures, "failed requests for the site's own files").toEqual([]);
  expect(page.problems.analyticsSent, "requests that reached an analytics host").toEqual([]);
}

/** Waits until every <img> on the page has loaded (or failed). */
export async function imagesSettled(page) {
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete)
  );
}

export { expect };

/**
 * Opens the filter panel and waits until it has finished sliding open.
 * While it opens, Playwright scrolls inside the half-open panel to reach a
 * button low in it, and the panel's growth then moves that button down under
 * the pointer. On a busy machine the press lands on the button and the
 * release a little above it, so the browser sends no click to the button and
 * the filter stays as it was.
 */
export async function openFilters(page) {
  const summary = page.locator("#panel1-header");
  await summary.getByTestId("ExpandMoreIcon").click();
  await expect(summary).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.locator(".MuiCollapse-root").filter({ has: page.locator("#panel1-content") })
  ).toHaveClass(/MuiCollapse-entered/);
}
