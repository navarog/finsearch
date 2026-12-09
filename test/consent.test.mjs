// The analytics question and the count without cookies are the same code in
// all three React repos (wyrmsearch, finsearch, expeditions). This test is
// the same in each of them: it pins the shared files by checksum, and checks
// that the page itself no longer loads Google's tag and that the app passes
// this site's own id.
//
// After an intended change to a shared file, make the same change in all
// three repos and put the new checksums here
// (sha256sum src/consent/* src/count/count.mjs e2e/consent.spec.mjs e2e/count.spec.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  "src/consent/consent.js": "614b02943c577aef0e3c5abc4ea14495fba30ea094184b1b6d992917eb1ca617",
  "src/consent/ConsentBanner.jsx": "a0bd44281d740fe09edad88f29bbdfa56574541bc0be27e3d1cd51524e2c95f6",
  "src/consent/Consent.css": "b366344a29f5c6d141d6a3e54c70184438d258d709d92d8a3533aa320c1a1dd2",
  "src/count/count.mjs": "5d917c65aa68c2daac1cca3115b6dc4db10eed80bbf94dbea2dd5ae0fd2ec5bf",
  "e2e/consent.spec.mjs": "c17aa159bbc22eb05052e7c461af45d835debd3ff35296f7af3ae5f387ff8a3d",
  "e2e/count.spec.mjs": "a4341916421b502fb55b64e01684499425a614af0325fd128b708cda15e3681b",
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
