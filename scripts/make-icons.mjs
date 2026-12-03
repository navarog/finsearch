// Makes the favicons, home-screen icons and link-preview image in public/.
// Needs Node and ImageMagick 6 (`convert`) with SVG support.
//   node scripts/make-icons.mjs                         icons only
//   node scripts/make-icons.mjs screenshot.png          icons and public/og-image.jpg
// The screenshot is the site's main view at 1280x800 from a local production build.
const CONFIG = {
  // The fish the site's favicon already showed, from the site's own icon set.
  source: "src/assets/icons/YoungFish.svg",
  background: "#45c0c5", // teal of src/assets/backgrounds/webpage.webp
  fit: 0.8,
  maskableFit: 0.66,
  title: "Finspan Card Search",
  tagline: "All 215 fish cards. Unofficial fan site.",
  font: "Liberation-Sans-Bold",
};

// Everything below is the same in all three card-search repos.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = (name) => join(root, "public", name);
const src = join(root, CONFIG.source);
const tmp = mkdtempSync(join(tmpdir(), "site-icons-"));
const magick = (...args) => execFileSync("convert", args, { stdio: "inherit" });

// The motif as a large transparent PNG, trimmed to its own outline.
const motif = join(tmp, "motif.png");
if (CONFIG.source.endsWith(".svg")) {
  magick("-background", "none", "-density", "1200", src, "-trim", "+repage", "-resize", "1024x1024", motif);
} else {
  // Raster source: cut out the disc, scale it up and firm up the black line art again.
  const { cx, cy, r } = CONFIG.disc;
  const d = 2 * r;
  magick(
    src, "-crop", `${d}x${d}+${cx - r}+${cy - r}`, "+repage",
    "(", "-size", `${d}x${d}`, "xc:black", "-fill", "white", "-draw", `circle ${r - 0.5},${r - 0.5} ${r - 0.5},0`, ")",
    "-alpha", "off", "-compose", "CopyOpacity", "-composite",
    "-filter", "Lanczos", "-resize", "1024x1024",
    "-channel", "RGB", "-level", "30%,70%", "+channel",
    motif,
  );
}

// fit: share of the square the motif's longer side may take.
function square(out, size, fit, background) {
  const inner = Math.round(size * fit);
  magick(
    "-size", `${size}x${size}`, `xc:${background}`,
    "(", motif, "-filter", "Lanczos", "-resize", `${inner}x${inner}`, ")",
    "-gravity", "center", "-composite", "-strip", "-depth", "8", out,
  );
}

// Browser tab: transparent, like the favicon the site already had.
const tabSizes = [16, 32, 48];
tabSizes.forEach((s) => square(join(tmp, `tab-${s}.png`), s, 1, "none"));
magick(...tabSizes.map((s) => join(tmp, `tab-${s}.png`)), pub("favicon.ico"));

if (CONFIG.source.endsWith(".svg")) {
  // Wrap the source SVG in a square viewBox so browsers do not stretch it.
  const svg = readFileSync(src, "utf8").replace(/<\?xml[^>]*\?>\s*/, "");
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
  const side = Math.max(w, h);
  const inner = svg.replace(/<svg\b/, `<svg x="${(side - w) / 2}" y="${(side - h) / 2}" width="${w}" height="${h}"`);
  writeFileSync(
    pub("favicon.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}">\n${inner.trim()}\n</svg>\n`,
  );
}

// Home screen: the motif on a plain background. Maskable icons keep it inside the
// central 80% circle that Android may crop to.
square(pub("apple-touch-icon.png"), 180, CONFIG.fit, CONFIG.background);
square(pub("icon-192.png"), 192, CONFIG.fit, CONFIG.background);
square(pub("icon-512.png"), 512, CONFIG.fit, CONFIG.background);
square(pub("icon-maskable-512.png"), 512, CONFIG.maskableFit, CONFIG.background);

// Link preview, only when a screenshot of the site is given:
//   node scripts/make-icons.mjs path/to/screenshot-1280x800.png
const screenshot = process.argv[2];
if (screenshot) {
  const badge = join(tmp, "badge.png");
  square(badge, 132, CONFIG.fit, CONFIG.background);
  magick(
    screenshot, "-resize", "1200x", "-gravity", "north", "-crop", "1200x630+0+0", "+repage",
    "(", "-size", "1200x300", "gradient:none-rgba(0,0,0,0.9)", ")", "-gravity", "south", "-composite",
    badge, "-gravity", "southwest", "-geometry", "+48+44", "-composite",
    "-fill", "white", "-font", CONFIG.font,
    "-pointsize", "64", "-annotate", "+204+98", CONFIG.title,
    "-fill", "#e8e8e8", "-pointsize", "30", "-annotate", "+206+50", CONFIG.tagline,
    "-strip", "-quality", "82", "-sampling-factor", "4:2:0", pub("og-image.jpg"),
  );
}

rmSync(tmp, { recursive: true });
