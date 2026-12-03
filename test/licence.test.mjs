// Guards the licence files so the MIT licence and the note about game content
// are not dropped by accident. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (name) => readFileSync(root + name, "utf8");
const notOfficial = "This is not an official Stonemaier product";

test("LICENSE is the MIT licence", () => {
  assert.ok(existsSync(root + "LICENSE"), "LICENSE is missing");
  const licence = read("LICENSE");
  assert.ok(licence.startsWith("MIT License\n"), "LICENSE must start with 'MIT License'");
  assert.match(licence, /^Copyright \(c\) \d{4}(-\d{4})? Matej Cief$/m);
});

test("package.json declares the MIT licence", () => {
  assert.equal(JSON.parse(read("package.json")).license, "MIT");
});

test("README keeps the note about Stonemaier Games content", () => {
  const readme = read("README.md");
  assert.match(readme, /^## Licence and credits$/m);
  assert.ok(readme.includes(notOfficial), `README must say "${notOfficial}"`);
});

test("NOTICE keeps the note about Stonemaier Games content", () => {
  assert.ok(existsSync(root + "NOTICE"), "NOTICE is missing");
  assert.ok(read("NOTICE").includes(notOfficial), `NOTICE must say "${notOfficial}"`);
});
