// e2e/contrast.mjs works out how far a text stands out from the ground under
// it, for e2e/readable-text.spec.mjs, and e2e/contrast.spec.mjs holds it
// against colours whose contrast is known. Both are the same in all three
// React repos (wyrmsearch, finsearch, expeditions), and so is this test: it
// pins them by checksum, like the consent banner's files.
//
// After an intended change to one of them, make the same change in all three
// repos and put the new checksums here (sha256sum e2e/contrast.mjs e2e/contrast.spec.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");

const SHARED = {
  "e2e/contrast.mjs": "4d2576df02960125f39946cab78c5d3a1043999c5f7bcd8962fd57a0bc849eb1",
  "e2e/contrast.spec.mjs": "71d592ebc6cb54c9b9bce47d74d79e3235f9ded47079cd1db475721cfb57ba9e",
};

test("the contrast reading and its control are the same in all three repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});
