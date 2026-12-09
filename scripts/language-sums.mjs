// The checksums of the language files (README, "Languages").
//
// The files under public/i18n/ are made by a tool outside this repository
// and are replaced whole, never edited here. test/language-files.sha256
// holds the SHA-256 of each, as `sha256sum` writes it, and
// test/language-sums.test.mjs compares: a file that was changed by hand, a
// file that is gone and a file nobody listed all fail there, with the words
// of `explain` below.
//
//   node scripts/language-sums.mjs          writes test/language-files.sha256
//   node scripts/language-sums.mjs --check  compares, and says what differs
//
// A maintainer runs the first after the files were made again, and commits
// the list with the files. No dependency. The same file in wyrmsearch,
// finsearch and expeditions.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);

/** The folder of the language files, and the list of their checksums. */
export const FOLDER = "public/i18n";
export const SUMS = "test/language-files.sha256";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Every file under the folder, by its path from the repository's root, in order. */
export const languageFiles = () =>
  readdirSync(new URL(`${FOLDER}/`, ROOT), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(fileURLToPath(ROOT), join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();

/** The checksums of the files as they are now: path -> SHA-256. */
export const sumsNow = () => new Map(languageFiles().map((path) => [path, sha256(readFileSync(new URL(path, ROOT)))]));

/** The list's text for `sums`: a line for each file, as `sha256sum` writes it. */
export const written = (sums) => [...sums].map(([path, sum]) => `${sum}  ${path}\n`).join("");

/** The checksums a list's text holds: path -> SHA-256. */
export const readList = (text) => new Map([...text.matchAll(/^([0-9a-f]{64}) {2}(.+)$/gm)].map(([, sum, path]) => [path, sum]));

/** The list as the repository holds it; empty when there is none. */
export function heldSums() {
  try {
    return readList(readFileSync(new URL(SUMS, ROOT), "utf8"));
  } catch {
    return new Map();
  }
}

/** What differs between the list (`held`) and the files (`now`), as lines: empty when nothing does. */
export function differences(held, now) {
  const found = [];
  for (const [path, sum] of now) {
    if (!held.has(path)) found.push(`not in the list: ${path}`);
    else if (held.get(path) !== sum) found.push(`changed: ${path}`);
  }
  for (const path of held.keys()) if (!now.has(path)) found.push(`missing: ${path}`);
  return found.sort();
}

/** What to tell whoever meets a difference: a contributor who mended a
 * translation by hand, or a maintainer who made the files again. */
export function explain(found) {
  const { name } = JSON.parse(readFileSync(new URL("package.json", ROOT), "utf8"));
  return [
    `The language files are not as ${SUMS} holds them:`,
    "",
    ...found.map((line) => `  ${line}`),
    "",
    `The files under ${FOLDER}/ are made by a tool outside this repository, and each is`,
    "replaced whole when it is made again. A change made to one by hand would be lost",
    "then, so this check holds every file as it was made.",
    "",
    "If you corrected a translation: thank you, a correction is welcome. Please send it",
    'with the "Suggest a better translation" button on the site (in the note under a',
    "translated card and in the footer) or as an issue at",
    `https://github.com/navarog/${name}/issues, and leave the file as it was.`,
    "",
    "If you are a maintainer and the files were made again, run",
    "  node scripts/language-sums.mjs",
    `and commit ${SUMS} together with the files.`,
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = sumsNow();
  if (process.argv.includes("--check")) {
    const found = differences(heldSums(), now);
    if (found.length) {
      console.error(explain(found));
      process.exit(1);
    }
    console.log(`${now.size} files under ${FOLDER}/ are as ${SUMS} holds them.`);
  } else {
    writeFileSync(new URL(SUMS, ROOT), written(now));
    console.log(`Wrote ${SUMS}: ${now.size} files under ${FOLDER}/.`);
  }
}
