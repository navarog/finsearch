// Files that are the same in wyrmsearch, finsearch and expeditions and that
// no other test pins: the footer's component and its stylesheet, and the
// browser test of the search field's label. Each is pinned by checksum, like
// the count chips' files in test/count-chips.test.mjs; this test is the same
// in the three repos too. After an intended change to one of the files, make
// it in all three repos and put the new checksum here
// (sha256sum src/footer/Footer.css src/footer/Footer.jsx e2e/search-label.spec.mjs).
// Run with `npm run test:data`.
//
// The footer's list of sites, src/footer/sites.json, is pinned whole by
// test/footer.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  "src/footer/Footer.css": "839748edfd6869139aed45a620dbc5d4ac9da437b211502778e65d2d113c6e50",
  "src/footer/Footer.jsx": "86c7c834b4a4dae8eeeefd8e35b6b24bbbbb6cffc38cd279e806ef3b37f12526",
  "e2e/search-label.spec.mjs": "ad7b7543f255f6253b70080ab86b295e80cabfff5137239e451e4ed4b0248f44",
};

// A test for each file, so that a run names every file that differs.
for (const [path, sum] of Object.entries(SHARED)) {
  test(`${path} is the same in all three repos`, () => {
    const now = sha256(path);
    assert.equal(now, sum, `${path} differs from the shared copy (its checksum is now ${now}): make the change in wyrmsearch, finsearch and expeditions, and put the new checksum into test/shared-files.test.mjs in each`);
  });
}
