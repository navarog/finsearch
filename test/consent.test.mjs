// The analytics question is the same code in all three React repos
// (wyrmsearch, finsearch, expeditions). This test is the same in each of
// them: it pins the shared files by checksum, and checks that the page itself
// no longer loads Google's tag and that the app passes this site's own id.
//
// After an intended change to a shared file, make the same change in all
// three repos and put the new checksums here (sha256sum src/consent/* e2e/consent.spec.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  "src/consent/consent.js": "b8f6cb45bc74038f917c0c111efab20c0b16375c467d4710bfb56b7bf7f81b1a",
  "src/consent/ConsentBanner.jsx": "ac390795866f014cf160631dfc36235ba589a127fa9709bfb501ad29b47e09e5",
  "src/consent/Consent.css": "86f89c9f4a26f395f333b37f24c53f413e396b66e031fb56ef6eacb64aea4aba",
  "e2e/consent.spec.mjs": "d86c5cc70a178a59a6b099c3148ac4a87a52a1ee2196b0e6e883ce272d57c7eb",
};

// Each site's Google Analytics measurement id, as public/index.html loaded it
// before the banner.
const MEASUREMENT_IDS = {
  wyrmsearch: "G-5EJT56YFB4",
  finsearch: "G-5ZQCX6650Q",
  expeditions: "G-61D8ZC6NQQ",
};

const current = JSON.parse(read("package.json")).name;

test("the shared consent files are the same in all three repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});

test("the page does not load Google's tag by itself", () => {
  const html = read("public/index.html");
  assert.doesNotMatch(html, /googletagmanager|google-analytics|gtag|dataLayer/);
});

test("the app asks once, with this site's name and its own measurement id", () => {
  const app = read("src/App.js");
  const banners = [...app.matchAll(/<ConsentBanner\s+site="([^"]+)"\s+measurementId="([^"]+)"\s*\/>/g)];
  assert.equal(banners.length, 1, "expected exactly one <ConsentBanner site=… measurementId=… />");
  assert.deepEqual([banners[0][1], banners[0][2]], [current, MEASUREMENT_IDS[current]]);
  // Nothing else in the app talks to Google Analytics.
  const id = MEASUREMENT_IDS[current];
  assert.equal(app.split(id).length - 1, 1, "the measurement id should appear only in the banner's props");
});

test("the footer offers the link that asks again", () => {
  const footer = read("src/footer/Footer.jsx");
  assert.match(footer, /import \{ openAnalyticsChoice \} from "\.\.\/consent\/consent";/);
  assert.match(footer, /onClick=\{openAnalyticsChoice\}>\s*Analytics choice\s*</);
});
