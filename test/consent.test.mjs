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
  "src/consent/consent.js": "b8ddaf22c1ad74e853ad4704776cd866875cc8d494e61b500f16879fac168272",
  "src/consent/ConsentBanner.jsx": "f2b76fdb77f44ad9ec8e3655c4afebceb5b2a5923d6e330a18a93434ff769519",
  "src/consent/Consent.css": "f4fc372e9e0b882fba9a69da7e032a0f3ac1677de7a6ce36a9cc458e2bbed032",
  "e2e/consent.spec.mjs": "38c736facef52bf11df3b9c5425ecbc1fe68e3f9aef7ab654f3a24b2956eb473",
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
