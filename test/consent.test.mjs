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
  "src/consent/consent.js": "614b02943c577aef0e3c5abc4ea14495fba30ea094184b1b6d992917eb1ca617",
  // The sentence in the banner is the same in wyrmsearch and finsearch;
  // expeditions' has no clause about the search.
  // test/consent-words.test.mjs holds each site's sentence.
  "src/consent/ConsentBanner.jsx": "656c41accf96cc24f1d9ccec52a1a325dcce5f8276f90ad1be4eaf8b5adc0f7f",
  "src/consent/Consent.css": "f4fc372e9e0b882fba9a69da7e032a0f3ac1677de7a6ce36a9cc458e2bbed032",
  "e2e/consent.spec.mjs": "6bed2b857db6d058b95309d3a84c4448b958b3b1783295670deb443999f3e418",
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
