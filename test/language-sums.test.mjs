// The language files are held as they were made (README, "Languages"): the
// files under public/i18n/ come from a tool outside this repository and are
// not edited by hand, and test/language-files.sha256 has the SHA-256 of
// each. A file that was changed, a file that is gone and a file that nobody
// listed fail here, and the message says what a contributor or a maintainer
// does next (scripts/language-sums.mjs has the words). Run with
// `npm run test:data`. The same file in wyrmsearch, finsearch and
// expeditions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FOLDER, SUMS, differences, explain, heldSums, languageFiles, readList, sumsNow, written } from "../scripts/language-sums.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every file under public/i18n is the file that was made for the site, by its SHA-256", () => {
  const found = differences(heldSums(), sumsNow());
  if (found.length) assert.fail(`\n\n${explain(found)}\n`);
});

test("the list of checksums is what the script writes: a line for each file, as sha256sum writes it, and nothing else", () => {
  const text = read(SUMS);
  assert.equal(text, written(readList(text)), `${SUMS} has a line that is no checksum of a file`);
  assert.deepEqual([...readList(text).keys()], languageFiles(), `${SUMS} lists the files of ${FOLDER}/, in order`);
  assert.ok(languageFiles().length > 1, "the folder has the list of languages and a language's file");
});

test("the check is red for one changed letter, for a file that is gone and for a file nobody listed, and says what to do", () => {
  const held = heldSums();
  const [first, second] = [...held.keys()];
  // One letter of one file: another SHA-256.
  const changed = new Map(held).set(first, held.get(first).replace(/^./, (digit) => (digit === "0" ? "1" : "0")));
  assert.deepEqual(differences(held, changed), [`changed: ${first}`]);
  const gone = new Map(held);
  gone.delete(second);
  assert.deepEqual(differences(held, gone), [`missing: ${second}`]);
  const more = new Map(held).set(`${FOLDER}/xx.js`, held.get(first));
  assert.deepEqual(differences(held, more), [`not in the list: ${FOLDER}/xx.js`]);
  assert.deepEqual(differences(held, new Map(held)), []);
  // The words: what the files are, the two ways a correction comes in, and
  // what a maintainer runs. No word asks anybody to edit a file.
  const said = explain([`changed: ${first}`]);
  const site = JSON.parse(read("package.json")).name;
  for (const part of [
    `changed: ${first}`,
    "made by a tool outside this repository",
    'the "Suggest a better translation" button',
    `https://github.com/navarog/${site}/issues`,
    "node scripts/language-sums.mjs",
    `commit ${SUMS}`,
  ])
    assert.ok(said.includes(part), `the message says: ${part}`);
  // The button it names is the one the site draws, and the form it opens is there.
  assert.match(read("src/i18n/Correction.jsx"), /t\("Suggest a better translation"\)/);
  assert.match(read(".github/ISSUE_TEMPLATE/translation.yml"), /^name: Suggest a better translation$/m);
});

test("the command says the same as this test: `--check` passes where the files are as the list holds them, and fails with the same words where not", () => {
  const found = differences(heldSums(), sumsNow());
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/language-sums.mjs", import.meta.url)), "--check"], { encoding: "utf8" });
  assert.deepEqual(
    [run.status, run.stdout, run.stderr],
    found.length ? [1, "", `${explain(found)}\n`] : [0, `${languageFiles().length} files under ${FOLDER}/ are as ${SUMS} holds them.\n`, ""]
  );
});
