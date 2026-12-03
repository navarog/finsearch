// Checks the site's name, icons and link-preview tags.
// Run with `npm run test:data`. Checks on build/ run only after `npm run build`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(root, ...p));
const pkg = JSON.parse(read("package.json"));
const site = `https://navarog.github.io/${pkg.homepage}/`;
const manifest = JSON.parse(read("public", "manifest.json"));
const html = read("public", "index.html").toString();
// The forage fish printed on the ocean mat are listed too, but they are not
// cards, so the description's card count leaves them out.
const cards = JSON.parse(read("src", "assets", "cards.json")).filter((card) => card.group !== "forage");

function pngSize(buf) {
  assert.equal(buf.toString("latin1", 1, 4), "PNG", "not a PNG file");
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

function icoSizes(buf) {
  assert.equal(buf.readUInt16LE(2), 1, "not an ICO file");
  return Array.from({ length: buf.readUInt16LE(4) }, (_, i) => {
    const w = buf[6 + 16 * i] || 256;
    const h = buf[7 + 16 * i] || 256;
    return `${w}x${h}`;
  });
}

function meta(attr, name) {
  const re = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`);
  const value = html.replace(/\s+/g, " ").match(re)?.[1];
  return value?.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

test("manifest has a real name, colours and a start URL inside the site", () => {
  for (const field of ["name", "short_name", "description", "start_url", "scope", "display", "theme_color", "background_color"]) {
    assert.ok(manifest[field], `manifest.${field} is missing`);
  }
  assert.ok(manifest.short_name.length <= 12, "short_name is cut off on home screens above 12 characters");
  const manifestUrl = new URL("manifest.json", site);
  assert.equal(new URL(manifest.start_url, manifestUrl).href, site);
  assert.equal(new URL(manifest.scope, manifestUrl).href, site);
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
});

test("every manifest icon exists with the stated size, including 192, 512 and maskable", () => {
  for (const icon of manifest.icons) {
    assert.equal(icon.type, "image/png");
    assert.equal(pngSize(read("public", icon.src)), icon.sizes, icon.src);
  }
  const has = (sizes, purpose) => manifest.icons.some((i) => i.sizes === sizes && (i.purpose || "any").split(" ").includes(purpose));
  assert.ok(has("192x192", "any"), "192 px icon");
  assert.ok(has("512x512", "any"), "512 px icon");
  assert.ok(has("512x512", "maskable"), "maskable icon");
});

test("index.html links favicons and an Apple touch icon that exist", () => {
  const links = [...html.matchAll(/<link\s+rel="(icon|apple-touch-icon)"\s+href="%PUBLIC_URL%\/([^"]+)"/g)];
  assert.ok(links.some(([, rel, f]) => rel === "icon" && f === "favicon.ico"));
  assert.ok(links.some(([, rel]) => rel === "apple-touch-icon"));
  assert.equal(meta("name", "apple-mobile-web-app-title"), manifest.short_name, "home-screen name on iOS");
  for (const [, rel, file] of links) {
    const buf = read("public", file);
    if (file.endsWith(".ico")) assert.deepEqual(icoSizes(buf), ["16x16", "32x32", "48x48"]);
    if (file.endsWith(".svg")) assert.match(buf.toString(), /^<svg[^>]+viewBox="0 0 ([\d.]+) \1"/);
    if (rel === "apple-touch-icon") assert.equal(pngSize(buf), "180x180");
  }
});

test("description is true: names the game, the card count and that the site is unofficial", () => {
  const description = meta("name", "description");
  assert.ok(description, "meta description");
  assert.equal(description, manifest.description);
  assert.ok(description.includes(` all ${cards.length} `), `description should say all ${cards.length} cards`);
  assert.ok(description.includes("not an official Stonemaier product"));
  assert.ok(description.length <= 160, `search results cut descriptions after about 160 characters; this one has ${description.length}`);
  assert.equal(meta("property", "og:description"), description);
});

test("index.html has canonical, Open Graph and Twitter card tags", () => {
  assert.ok(html.includes(`<link rel="canonical" href="${site}" />`));
  assert.equal(meta("property", "og:url"), site);
  assert.equal(meta("property", "og:title"), html.match(/<title>([^<]+)<\/title>/)[1]);
  assert.equal(meta("property", "og:type"), "website");
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  const image = meta("property", "og:image");
  assert.ok(image.startsWith(site), "og:image must be an absolute URL on the site");
  const file = read("public", image.slice(site.length));
  assert.ok(file.length < 200 * 1024, `preview image is ${file.length} bytes`);
  assert.equal(file[0], 0xff, "preview image is a JPEG");
  assert.equal(meta("property", "og:image:width"), "1200");
  assert.equal(meta("property", "og:image:height"), "630");
  assert.equal(jpegSize(file), "1200x630");
});

function jpegSize(buf) {
  for (let i = 2; i < buf.length; ) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return `${buf.readUInt16BE(i + 7)}x${buf.readUInt16BE(i + 5)}`;
    i += 2 + buf.readUInt16BE(i + 2);
  }
}

const defaults = /React App|create-react-app/i;
function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else yield p;
  }
}

test("nothing in public/ still carries Create React App defaults", () => {
  for (const f of files(join(root, "public"))) {
    if (/\.(html|json|txt|svg)$/.test(f)) assert.doesNotMatch(readFileSync(f, "utf8"), defaults, relative(root, f));
  }
  assert.ok(!existsSync(join(root, "public", "logo192.png")), "React logo logo192.png");
  assert.ok(!existsSync(join(root, "public", "logo512.png")), "React logo logo512.png");
});

test("the built site carries no Create React App defaults", { skip: !existsSync(join(root, "build")) && "no build/ yet" }, () => {
  for (const f of files(join(root, "build"))) {
    if (/\.(html|json|txt|svg|js|css)$/.test(f) && !f.endsWith(".map") && !f.endsWith(".LICENSE.txt")) {
      assert.doesNotMatch(readFileSync(f, "utf8"), defaults, relative(root, f));
    }
  }
  const built = readFileSync(join(root, "build", "index.html"), "utf8");
  assert.ok(built.includes(`href="/${pkg.homepage}/manifest.json"`), "manifest link under the site path");
  assert.ok(built.includes(`content="${site}og-image.jpg"`));
});
