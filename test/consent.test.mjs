// The analytics question and the count without cookies are the same code in
// all three React repos (wyrmsearch, finsearch, expeditions). This test is
// the same in each of them: it pins the shared files by checksum, and checks
// that the page itself no longer loads Google's tag and that the app passes
// this site's own id.
//
// After an intended change to a shared file, make the same change in all
// three repos and put the new checksums here
// (sha256sum src/consent/* src/count/count.mjs e2e/consent.spec.mjs e2e/consent-one-line.spec.mjs e2e/count.spec.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  "src/consent/consent.js": "614b02943c577aef0e3c5abc4ea14495fba30ea094184b1b6d992917eb1ca617",
  "src/consent/ConsentBanner.jsx": "bcdf26ae5841112e5366c1115749af00c926aa8f930c20e43323ce400353b281",
  "src/consent/Consent.css": "03e9bc059d599fe25e8bc2e694fc28bef8a21b9d7b919fa04b60292d70650bc6",
  "src/count/count.mjs": "005a18a1b6276bca781b237cbdae1196ee45e8f59d634e67a1e2aab6def20e13",
  "e2e/consent.spec.mjs": "bf0f86c280960ddfa55a5e6c7f141f2b5734bc93d5c30b1de10732cd80cf249e",
  "e2e/consent-one-line.spec.mjs": "85ccce17f9abac202defb98fb7d0397f90d684d7853133a7987ee8f09da0c52e",
  "e2e/count.spec.mjs": "5d280dcdcc19b6fe97c30d1d73e2592e82f116d73adebb44c3cae371ffb0ba46",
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
  assert.match(footer, /onClick=\{openAnalyticsChoice\}>\s*\{t\("Analytics choice"\)\}\s*</);
});
