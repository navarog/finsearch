// The count without cookies, the list of what the site keeps in a browser,
// and what is left of the time with Google Analytics (the removal of what
// that time left in a visitor's browser, and the tests that the site asks
// Google Analytics for nothing and asks the visitor nothing) are the same
// in all three React repos (wyrmsearch, finsearch, expeditions). This test
// is the same in each of them: it pins those files by checksum.
//
// After an intended change to one of them, make the same change in all
// three repos and put the new checksums here (sha256sum, with the paths
// below).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  // The count.
  "src/count/count.mjs": "915a199914c2e281c4103088f086c45d7d709ed5fd951538d576ec4aef4f648d",
  "e2e/count.spec.mjs": "21a985823d9c3e0481dc8db3d92d3f71e1a1fd46156bd8c867728fd0bc640ee4",
  "e2e/count-line.spec.mjs": "5b1331517472524bc582bf7a8fd682b54d1182f3bf348df4592f348d368e8cb8",
  "test/what-is-counted.test.mjs": "a198af81d19ce2412659208102e9e6035ed333f6b84af2ab88b50cc8f51dd685",
  // What the site keeps in a browser.
  "e2e/kept.mjs": "99497b8ca40f533e6fd5e877774385abbad5c234b22ee07126f8acf89567379c",
  "e2e/kept-in-browser.spec.mjs": "d0df9fae2c3945f7d22962656c1fa8d4689c05f9d6219349d799dc61b82082e0",
  // What is left of the time with Google Analytics.
  "src/leftovers/leftovers.mjs": "936232952165f9626bcac3ae39544736148e6fd1dabab41ac4816b44af17e3a4",
  "e2e/leftovers.spec.mjs": "eb2b753d581002082775003e40168278e3862a7469fa7eca792e3cf58cd78392",
  "e2e/no-analytics.spec.mjs": "95ed40c4bd07257a821d1cc699b622f68b9dad991b96e1862c6b1a4b27b68283",
  "test/leftovers.test.mjs": "52caacdbaf20bb5dd2debd1aea0a6b6f3ffff1ab6208ee73288fb3c34e71e186",
  "test/no-analytics.test.mjs": "a5bcde452522ffcc25615953b13b51238a41ec449ad01e32742892e5dea90d1b",
};

// A test for each file, so that a run names every file that differs.
for (const [path, sum] of Object.entries(SHARED)) {
  test(`${path} is the same in all three repos`, () => {
    const now = sha256(path);
    assert.equal(now, sum, `${path} differs from the shared copy (its checksum is now ${now}): make the change in wyrmsearch, finsearch and expeditions, and put the new checksum into test/count-pins.test.mjs in each`);
  });
}
