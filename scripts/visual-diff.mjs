// Visual comparison of two production builds, with no committed baseline
// images. It serves both builds under the site's base path, takes the same
// screenshots of each in the same browser, compares them pixel by pixel and
// writes an HTML report with the images side by side and the share of
// changed pixels per view. It reports; it never fails on differences.
//
//   npm run visual:diff -- --base <base build dir> --head <head build dir> [--out visual-diff-report] [--port 4221]
//
// See "Testing" in README.md for how to build the base version.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { serveBuild, basePath } from "./serve-build.mjs";

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const MAX_HEIGHT = 3000; // long pages are cut here, so the report stays light

// The fixed list of views, in a fixed order. Each one starts from a fresh
// page at the site's base path (plus `query`, if given); `steps` brings it into
// the state to capture. The filter panel is closed in the home, search and
// shared-link views and open in the filter views.
const searchBox = (page) => page.getByRole("textbox", { name: "Search the cards" });
const openFilters = (page) => page.locator("#panel1-header").getByTestId("ExpandMoreIcon").click();
const chip = (page, group, name) =>
  page
    .getByRole("group", { name: new RegExp(`^${group}`) })
    .getByRole("button", { name: new RegExp(`^${name} \\(`) })
    .click();
const VIEWS = [
  { name: "home-desktop", viewport: DESKTOP },
  { name: "home-phone", viewport: PHONE },
  {
    name: "search-anglerfish-desktop",
    viewport: DESKTOP,
    steps: (page) => searchBox(page).fill("Anglerfish"),
  },
  { name: "filters-open-desktop", viewport: DESKTOP, steps: openFilters },
  { name: "filters-open-phone", viewport: PHONE, steps: openFilters },
  {
    name: "bioluminescent-phone",
    viewport: PHONE,
    steps: async (page) => {
      await openFilters(page);
      await chip(page, "Tags", "Bioluminescent");
    },
  },
  {
    // Sharks & Reefs cards: coral costs, coloured bands, expansion logo.
    name: "sharks-and-reefs-desktop",
    viewport: DESKTOP,
    steps: async (page) => {
      await openFilters(page);
      await chip(page, "Expansion", "Base game");
    },
  },
  {
    // The starters and the forage fish, without the main cards.
    name: "starter-fish-desktop",
    viewport: DESKTOP,
    query: "?deck=starter,forage",
  },
  {
    // An icon in the search box is drawn over the text field.
    name: "icon-search-desktop",
    viewport: DESKTOP,
    steps: (page) => searchBox(page).fill("[AnyCoral]"),
  },
  {
    // A shared link: twilight fish, highest points first, panel closed.
    name: "shared-link-desktop",
    viewport: DESKTOP,
    query: "?zone=twilight&sort=points&order=desc",
  },
  {
    name: "no-results-desktop",
    viewport: DESKTOP,
    steps: (page) => searchBox(page).fill("qqzzxxvv"),
  },
];

const ANALYTICS = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/;
const FREEZE_CSS = `*, *::before, *::after {
  animation: none !important; transition: none !important; caret-color: transparent !important;
}`;

const { values: args } = parseArgs({
  options: {
    base: { type: "string" },
    head: { type: "string", default: "build" },
    out: { type: "string", default: "visual-diff-report" },
    port: { type: "string", default: "4221" },
    threshold: { type: "string", default: "0" },
  },
});
if (!args.base) {
  console.error("Usage: npm run visual:diff -- --base <base build dir> [--head build] [--out dir]");
  process.exit(2);
}
for (const dir of [args.base, args.head]) {
  if (!existsSync(join(dir, "index.html"))) {
    console.error(`${dir} has no index.html; build it first.`);
    process.exit(2);
  }
}

const base = basePath();
const port = Number(args.port);
const threshold = Number(args.threshold); // per channel, 0..255
const outDir = resolve(args.out);
mkdirSync(outDir, { recursive: true });

const servers = await Promise.all([
  serveBuild({ buildDir: args.base, port, base }),
  serveBuild({ buildDir: args.head, port: port + 1, base }),
]);
const sites = {
  base: `http://127.0.0.1:${port}${base}`,
  head: `http://127.0.0.1:${port + 1}${base}`,
};
// Single-threaded, CPU-only raster: without these flags the edges of rounded
// cards come out a few pixels different from run to run.
const browser = await chromium.launch({
  args: [
    "--num-raster-threads=1",
    "--disable-partial-raster",
    "--disable-gpu-rasterization",
    "--force-color-profile=srgb",
  ],
});

async function capture(url, view) {
  const context = await browser.newContext({
    viewport: view.viewport,
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
  });
  await context.route(ANALYTICS, (route) => route.abort());
  // Nothing but the build that is pictured is asked for anything: every
  // request to another host is stopped before it leaves, the counter's
  // among them (src/count/count.mjs). A build on this machine's address
  // counts nothing anyway.
  await context.route((address) => address.origin !== new URL(url).origin, (route) => route.abort("blockedbyclient"));
  const page = await context.newPage();
  page.setDefaultTimeout(5_000);
  let note = "";
  try {
    await page.goto(url + (view.query ?? ""), { waitUntil: "networkidle" });
    await page.addStyleTag({ content: FREEZE_CSS });
    // If a step fails (say the page is blank), capture the page as it is.
    if (view.steps) await view.steps(page).catch((err) => (note = firstLine(err)));
    await page.mouse.move(0, 0); // no hover effects or tooltips
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((img) => img.complete));
    await page.waitForTimeout(300); // let React finish the last render
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const png = await page.screenshot({
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      clip: { x: 0, y: 0, width: view.viewport.width, height: Math.min(height, MAX_HEIGHT) },
    });
    return { png, note };
  } finally {
    await context.close();
  }
}

// Pixel comparison runs in the browser (canvas), so no image library is needed.
async function compare(comparePage, a, b) {
  return comparePage.evaluate(
    async ({ a, b, threshold }) => {
      const load = (src) =>
        new Promise((ok, fail) => {
          const img = new Image();
          img.onload = () => ok(img);
          img.onerror = fail;
          img.src = src;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = Math.max(ia.width, ib.width);
      const h = Math.max(ia.height, ib.height);
      const pixels = (img) => {
        const c = new OffscreenCanvas(w, h);
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, w, h).data;
      };
      const pa = pixels(ia);
      const pb = pixels(ib);
      const out = new OffscreenCanvas(w, h);
      const octx = out.getContext("2d");
      const diff = octx.createImageData(w, h);
      let changed = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const x = (i / 4) % w;
        const y = Math.floor(i / 4 / w);
        const outside = x >= ia.width || y >= ia.height || x >= ib.width || y >= ib.height;
        const differs =
          outside ||
          Math.abs(pa[i] - pb[i]) > threshold ||
          Math.abs(pa[i + 1] - pb[i + 1]) > threshold ||
          Math.abs(pa[i + 2] - pb[i + 2]) > threshold ||
          Math.abs(pa[i + 3] - pb[i + 3]) > threshold;
        if (differs) {
          changed++;
          diff.data.set([255, 0, 80, 255], i);
        } else {
          const grey = 0.3 * pb[i] + 0.59 * pb[i + 1] + 0.11 * pb[i + 2];
          const faded = 255 - (255 - grey) * 0.25;
          diff.data.set([faded, faded, faded, 255], i);
        }
      }
      octx.putImageData(diff, 0, 0);
      const blob = await out.convertToBlob({ type: "image/png" });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return {
        changed,
        total: w * h,
        sizeA: [ia.width, ia.height],
        sizeB: [ib.width, ib.height],
        diffPng: btoa(binary),
      };
    },
    {
      a: "data:image/png;base64," + a.toString("base64"),
      b: "data:image/png;base64," + b.toString("base64"),
      threshold,
    }
  );
}

const results = [];
try {
  const comparePage = await browser.newPage();
  for (const view of VIEWS) {
    const row = { name: view.name, viewport: view.viewport };
    try {
      const shots = {};
      for (const side of ["base", "head"]) {
        const { png, note } = await capture(sites[side], view);
        shots[side] = png;
        if (note) row.notes = [...(row.notes || []), `${side}: a step failed: ${note}`];
        writeFileSync(join(outDir, `${view.name}-${side}.png`), png);
      }
      const result = await compare(comparePage, shots.base, shots.head);
      writeFileSync(join(outDir, `${view.name}-diff.png`), Buffer.from(result.diffPng, "base64"));
      Object.assign(row, {
        share: result.changed / result.total,
        changed: result.changed,
        sizeBase: result.sizeA,
        sizeHead: result.sizeB,
      });
    } catch (err) {
      row.error = firstLine(err);
    }
    results.push(row);
    const summary = row.error
      ? `error: ${row.error}`
      : `${(row.share * 100).toFixed(3)}% changed` + (row.notes ? ` (${row.notes.join("; ")})` : "");
    console.log(`${view.name.padEnd(36)} ${summary}`);
  }
} finally {
  await browser.close();
  servers.forEach((s) => s.close());
}

writeFileSync(join(outDir, "results.json"), JSON.stringify(results, null, 2) + "\n");
writeFileSync(join(outDir, "index.html"), report(results));
console.log(`\nReport: ${join(outDir, "index.html")}`);

function firstLine(err) {
  return String(err?.message || err).split("\n")[0];
}

function report(rows) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const pct = (r) => (r.error ? "error" : `${(r.share * 100).toFixed(3)}%`);
  const body = rows
    .map(
      (r) => `
<section id="${esc(r.name)}">
  <h2>${esc(r.name)} <small>${r.viewport.width}×${r.viewport.height}</small>
    <span class="${r.error ? "err" : r.changed ? "changed" : "same"}">${pct(r)}</span></h2>
  ${
    r.error
      ? `<p class="err">${esc(r.error)}</p>`
      : `${(r.notes || []).map((n) => `<p class="err">${esc(n)}</p>`).join("")}
  <p>${r.changed.toLocaleString("en")} pixels changed. Base ${r.sizeBase.join("×")},
         head ${r.sizeHead.join("×")}.</p>
  <div class="row">
    <figure><figcaption>base</figcaption><img src="${esc(r.name)}-base.png" loading="lazy"></figure>
    <figure><figcaption>head</figcaption><img src="${esc(r.name)}-head.png" loading="lazy"></figure>
    <figure><figcaption>changed pixels in red</figcaption><img src="${esc(r.name)}-diff.png" loading="lazy"></figure>
  </div>`
  }
</section>`
    )
    .join("\n");
  const table = rows
    .map((r) => `<tr><td><a href="#${esc(r.name)}">${esc(r.name)}</a></td><td>${pct(r)}</td></tr>`)
    .join("");
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Visual diff</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 1rem; }
  table { border-collapse: collapse; } td { padding: 2px 12px 2px 0; }
  .row { display: flex; gap: 8px; align-items: flex-start; overflow-x: auto; }
  figure { margin: 0; flex: 1 1 0; min-width: 200px; } img { width: 100%; border: 1px solid #ccc; }
  .changed, .err { color: #c00; } .same { color: #070; } small { color: #666; font-weight: normal; }
</style>
<h1>Visual diff: base vs head</h1>
<p>Share of changed pixels per view (threshold ${threshold} per channel). Pages longer than
${MAX_HEIGHT}px are cut at ${MAX_HEIGHT}px.</p>
<table><tr><th align="left">view</th><th align="left">changed</th></tr>${table}</table>
${body}
</html>
`;
}
