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
  "src/footer/Footer.css": "7822a6c1fa8afd460a03dcc0ed78bdda3af8acb2417cf16485cc642df4838863",
  "src/footer/Footer.jsx": "953e10b01844f017dad4fc3906d761b203f26031485889b81e9cf1cc6e6bdf47",
  "e2e/search-label.spec.mjs": "85114090fca04b8d9a222e765af10b6ab9b61168412fcac545619209ccfbd63b",
};

// A test for each file, so that a run names every file that differs.
for (const [path, sum] of Object.entries(SHARED)) {
  test(`${path} is the same in all three repos`, () => {
    const now = sha256(path);
    assert.equal(now, sum, `${path} differs from the shared copy (its checksum is now ${now}): make the change in wyrmsearch, finsearch and expeditions, and put the new checksum into test/shared-files.test.mjs in each`);
  });
}
