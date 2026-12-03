// Guards the licence files so the MIT licence and the note about game content
// are not dropped by accident. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (name) => readFileSync(root + name, "utf8");
const notOfficial = "This is not an official Stonemaier product";
const unofficial = "This is an unofficial fan project.";

// The standard MIT text after the copyright line. GitHub only recognises the
// licence when this text is unchanged.
const mitBody = `
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

test("LICENSE is the MIT licence", () => {
  assert.ok(existsSync(root + "LICENSE"), "LICENSE is missing");
  const licence = read("LICENSE");
  assert.ok(licence.startsWith("MIT License\n"), "LICENSE must start with 'MIT License'");
  const [first, blank, copyright, ...rest] = licence.split("\n");
  assert.equal(first, "MIT License");
  assert.equal(blank, "");
  assert.match(copyright, /^Copyright \(c\) \d{4}(-\d{4})? Matej Cief$/);
  assert.equal(rest.join("\n"), mitBody, "the MIT text after the copyright line must be the standard text");
});

test("package.json declares the MIT licence", () => {
  assert.equal(JSON.parse(read("package.json")).license, "MIT");
});

test("README keeps the note about Stonemaier Games content", () => {
  const readme = read("README.md");
  assert.match(readme, /^## Licence and credits$/m);
  assert.ok(readme.includes(notOfficial), `README must say "${notOfficial}"`);
  assert.ok(readme.includes(unofficial), `README must say "${unofficial}"`);
});

test("every path the README licence section names exists", () => {
  const section = read("README.md").split(/^## Licence and credits$/m)[1] ?? "";
  const paths = [...section.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  assert.ok(paths.length > 0, "the licence section names no files");
  for (const path of paths) {
    assert.ok(existsSync(root + path), `README names ${path}, which does not exist`);
  }
});

// Text copied from Stonemaier's website is not openly licensed. Where a repo
// keeps such copies, the README and NOTICE must say the MIT licence does not
// cover them.
const copiedText = ["scripts/rulings/stonemaier-comments.json", "scripts/rulings/stonemaier-faq.json"];

test("copied Stonemaier page text is named as not covered", () => {
  const section = read("README.md").split(/^## Licence and credits$/m)[1] ?? "";
  const notice = existsSync(root + "NOTICE") ? read("NOTICE") : "";
  for (const path of copiedText.filter((path) => existsSync(root + path))) {
    assert.ok(section.includes("`" + path + "`"), `README licence section must name ${path}`);
    assert.ok(notice.includes(path), `NOTICE must name ${path}`);
  }
});

test("NOTICE keeps the note about Stonemaier Games content", () => {
  assert.ok(existsSync(root + "NOTICE"), "NOTICE is missing");
  const notice = read("NOTICE");
  assert.ok(notice.includes(notOfficial), `NOTICE must say "${notOfficial}"`);
  assert.ok(notice.includes(unofficial), `NOTICE must say "${unofficial}"`);
});
