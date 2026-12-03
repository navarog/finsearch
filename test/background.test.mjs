// Guards the page background against a return of the iOS bug, where the
// picture scrolled with the page because iOS Safari ignores
// `background-attachment: fixed`. The picture must sit on a fixed layer
// (`body::before`) instead.
//
// Source styles are always checked. The built CSS is checked too when
// `build/` exists, so run `npm run build` first for the full check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function listFiles(dir, extensions) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name))
    .filter((file) => extensions.some((ext) => file.endsWith(ext)));
}

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

// Declarations of the first rule whose selector list contains `selector`.
function ruleBody(css, selector) {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(",").map((s) => s.trim());
    if (selectors.includes(selector)) return match[2];
  }
  return null;
}

function checkStyles(css, label) {
  assert.doesNotMatch(
    css,
    /background-attachment\s*:\s*fixed|background\s*:[^;}]*\bfixed\b/,
    `${label} uses background-attachment: fixed, which iOS Safari ignores`,
  );
  const layer = ruleBody(css, "body::before") ?? ruleBody(css, "body:before");
  assert.ok(layer, `${label} has no body::before background layer`);
  assert.match(layer, /position\s*:\s*fixed/, `${label}: the layer is not position: fixed`);
  assert.match(layer, /z-index\s*:\s*-1/, `${label}: the layer is not behind the content`);
  assert.match(layer, /content\s*:/, `${label}: the layer has no content, so it is not drawn`);
  assert.match(layer, /background-image\s*:\s*url\(/, `${label}: the layer has no picture`);
}

test("source styles put the page background on a fixed layer", () => {
  const files = listFiles(join(root, "src"), [".css", ".scss"]);
  const css = files.map((file) => stripComments(readFileSync(file, "utf8"))).join("\n");
  checkStyles(css, "src/");
});

test("built CSS puts the page background on a fixed layer", (t) => {
  const dir = join(root, "build", "static", "css");
  if (!existsSync(dir)) {
    t.skip("no build/ folder; run `npm run build` first");
    return;
  }
  const files = listFiles(dir, [".css"]);
  assert.ok(files.length > 0, "build/static/css has no CSS files");
  const css = files.map((file) => stripComments(readFileSync(file, "utf8"))).join("\n");
  checkStyles(css, "build/static/css");
});
