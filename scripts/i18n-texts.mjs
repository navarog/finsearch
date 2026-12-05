#!/usr/bin/env node
// Lists every text of the interface: each text the code hands to the lookup
// (src/i18n/i18n.mjs), by its English wording, with the files that use it.
// These are the keys of `texts` in a language's file (README, "Languages").
//
//   node scripts/i18n-texts.mjs          the texts, one per line, then a count
//   node scripts/i18n-texts.mjs --json   each with its kind and its files
//
// The code keeps to one rule so that the texts can be read off it: the
// lookup is always called `t`, and a text is written out in double quotes
// where it is looked up:
//   t("Close")
//   t.rich("see the <page>{game} page</page>.", …)
//   t.plural(count, "{count} ruling", "{count} rulings", …)
// A call that does not (a text from a variable, a template, single quotes)
// is listed under `problems`, and test/i18n.test.mjs fails on it. A comment
// that spells out such a call is read as one, so write none.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const STRING = '"(?:[^"\\\\\\n]|\\\\.)*"';
// Every call of the lookup that takes a text, up to its opening bracket.
const CALL = /\bt(\.rich|\.plural)?\(/g;
const TEXT = new RegExp(`^\\s*(${STRING})\\s*[,)]`);
// The count comes first; it is code, and holds no double quote.
const PLURAL = new RegExp(`^[^"]*?,\\s*(${STRING})\\s*,\\s*(${STRING})\\s*[,)]`);

const sourceFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(path);
      return /\.(js|jsx|mjs)$/.test(entry.name) && !/\.test\.js$/.test(entry.name) ? [path] : [];
    });

/**
 * The texts under `root`/src: `texts` is a list of { text, kind, files },
 * where kind is "text", "rich" or "plural"; a plural has the text for one
 * as `one` and is listed by the text for the rest. `problems` lists the
 * calls that name no text, as "file:line: the line".
 */
export function interfaceTexts(root = ROOT) {
  const found = new Map();
  const problems = [];
  const add = (text, kind, file, one) => {
    const entry = found.get(text) || { text, kind, files: [] };
    // A text looked up with a count somewhere is a plural everywhere.
    if (kind === "plural") Object.assign(entry, { kind, one });
    else if (entry.kind !== "plural" && kind === "rich") entry.kind = kind;
    if (!entry.files.includes(file)) entry.files.push(file);
    found.set(text, entry);
  };

  for (const path of sourceFiles(join(root, "src"))) {
    const file = relative(root, path).split("\\").join("/");
    const source = readFileSync(path, "utf8");
    for (const call of source.matchAll(CALL)) {
      const rest = source.slice(call.index + call[0].length);
      const line = source.slice(0, call.index).split("\n").length;
      const problem = () => problems.push(`${file}:${line}: ${source.split("\n")[line - 1].trim()}`);
      if (call[1] === ".plural") {
        const texts = PLURAL.exec(rest);
        if (!texts) problem();
        else add(JSON.parse(texts[2]), "plural", file, JSON.parse(texts[1]));
      } else {
        const text = TEXT.exec(rest);
        if (!text) problem();
        else add(JSON.parse(text[1]), call[1] === ".rich" ? "rich" : "text", file);
      }
    }
  }

  const texts = [...found.values()].sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
  return { texts, problems };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { texts, problems } = interfaceTexts();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ texts, problems }, null, 2));
  } else {
    for (const entry of texts) console.log(entry.kind === "plural" ? `${entry.one}\n${entry.text}` : entry.text);
    const count = texts.reduce((sum, entry) => sum + (entry.kind === "plural" ? 2 : 1), 0);
    console.error(`${count} texts`);
    for (const problem of problems) console.error(`not a text written out: ${problem}`);
  }
  if (problems.length) process.exitCode = 1;
}
